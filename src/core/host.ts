import type { EndSummary } from './records';
import { newSeed } from './seed';
import type { Storage } from './storage';
import type {
  AudioService, Difficulty, GameContext, GameDefinition, GameInstance, GameModule, GameSave, Outcome,
} from './types';

export type HostPhase = 'loading' | 'running' | 'paused' | 'countdown' | 'ended' | 'error';
export interface HostState {
  phase: HostPhase;
  value: number; // với streak: chuỗi thắng hiện tại của mức này
  countdown: 3 | 2 | 1 | null;
  summary: EndSummary | null;
  error: 'load' | 'game' | null; // 'load': import() lỗi, cần tải lại trang
  oldSaveDropped: boolean;
}
export interface GameHost {
  readonly state: HostState;
  subscribe(fn: () => void): () => void;
  start(): Promise<void>; // có ván dở thì chơi tiếp, không thì ván mới ở difficulty
  pause(): void;
  resume(): void;
  hasProgress(): boolean; // getState() khác null: cần hỏi trước khi chơi lại
  restart(): Promise<void>; // xử lý ván cũ theo onAbandon rồi mount với hạt giống mới
  retry(): Promise<void>; // sau lỗi 'game': mở lại từ ván đã lưu
  dropAndRestart(): Promise<void>; // sau lỗi 'game': abandonSave(def, 'broken') rồi ván mới
  flush(): Promise<void>; // lưu ngay
  destroy(): Promise<void>; // lưu rồi gọi instance.destroy()
}

export function createHost(o: {
  def: GameDefinition; difficulty: Difficulty; el: HTMLElement; storage: Storage;
  audio: AudioService; vibrate(ms: number): void; announce(text: string): void; reducedMotion: boolean;
}): GameHost {
  const { def, storage } = o;
  const listeners = new Set<() => void>();
  const busy = new Set<string>();
  const initial: HostState = {
    phase: 'loading', value: 0, countdown: null, summary: null, error: null, oldSaveDropped: false,
  };
  let state = initial;
  let level = o.difficulty;
  let token = 0; // đổi khi instance hiện tại không còn hiệu lực
  let instance: GameInstance | undefined;
  let ended = false;
  let pauseRequested = false; // pause() gọi khi game còn đang tải
  let destroyed = false;
  let countdownTimer: ReturnType<typeof setTimeout> | undefined;
  let autosave: ReturnType<typeof setInterval> | undefined;

  const set = (patch: Partial<HostState>) => {
    state = { ...state, ...patch };
    listeners.forEach((fn) => fn());
  };
  const stopTimers = () => {
    clearTimeout(countdownTimer);
    clearInterval(autosave);
  };
  const destroyInstance = (target: GameInstance) => {
    try {
      target.destroy();
    } catch (error) {
      console.error(error);
    }
  };
  /** Vô hiệu mọi callback của instance hiện tại rồi hủy nó. */
  function drop() {
    token++;
    stopTimers();
    const old = instance;
    instance = undefined;
    if (old) destroyInstance(old);
  }
  function fail(error: 'load' | 'game', cause?: unknown) {
    if (cause !== undefined) console.error(cause);
    drop();
    set({ phase: 'error', error, countdown: null });
  }
  /** Gọi vào game; lỗi thì chuyển sang màn lỗi. */
  function guard<T>(run: () => T): T | undefined {
    try {
      return run();
    } catch (error) {
      fail('game', error);
      return undefined;
    }
  }

  async function save() {
    const target = instance;
    if (!target || ended) return;
    // Bản sao: game sửa tiếp đối tượng đã trả cũng không đổi ván đã lưu.
    const snapshot = guard(() => structuredClone(target.getState()));
    if (snapshot === null || snapshot === undefined) return;
    // Không await gì trước putSave: phải kịp ghi khi trang bị ẩn.
    await storage.putSave({
      gameId: def.id, difficulty: level, saveVersion: def.saveVersion,
      value: state.value, state: snapshot, updatedAt: Date.now(),
    });
  }

  function run() {
    const mine = token;
    set({ phase: 'running', countdown: null });
    guard(() => instance!.resume());
    if (mine === token && !ended && def.realtime) autosave = setInterval(() => void save(), 5000);
  }
  function countDown(n: 3 | 2 | 1) {
    set({ phase: 'countdown', countdown: n });
    countdownTimer = setTimeout(() => (n === 1 ? run() : countDown((n - 1) as 2 | 1)), 1000);
  }

  function context(mine: number, savedState: unknown): GameContext {
    const alive = () => mine === token;
    const playing = () => alive() && !ended;
    const settings = storage.settings;
    return {
      locale: settings.locale,
      difficulty: level,
      seed: newSeed(),
      savedState,
      settings,
      reducedMotion: o.reducedMotion,
      audio: {
        load: async (sounds) => {
          if (alive()) await o.audio.load(sounds);
        },
        play: (name) => {
          if (alive()) o.audio.play(name);
        },
      },
      vibrate: (ms) => {
        if (alive()) o.vibrate(ms);
      },
      announce: (text) => {
        if (playing()) o.announce(text);
      },
      gameData: {
        get: () => (alive() ? storage.meta.gameData[def.id] : undefined),
        set: (value) => {
          if (alive()) void storage.setMeta({ gameData: { ...storage.meta.gameData, [def.id]: value } });
        },
      },
      onScore: (value) => {
        if (playing()) set({ value });
      },
      onSave: () => {
        if (playing()) void save();
      },
      onEnd: (result: { value: number; outcome: Outcome }) => {
        if (!playing()) return;
        ended = true;
        stopTimers();
        void storage.endGame(def, level, result).then((summary) => {
          if (alive()) set({ phase: 'ended', summary, value: summary.value, countdown: null });
        });
      },
      onError: (error) => {
        if (playing()) fail('game', error);
      },
    };
  }

  /** Mount ván dở `saved`, không có thì ván mới ở `level`. */
  async function open(saved: GameSave | undefined) {
    if (destroyed) return;
    drop();
    const mine = token;
    ended = false;
    pauseRequested = false;
    if (saved) level = saved.difficulty;
    const fresh = () => (def.metric === 'streak' ? storage.record(def.id, level).currentStreak : 0);
    set({ ...initial, value: saved ? saved.value : fresh() });
    // Ván của bản mới hơn: tải lại trang, không đụng tới ván.
    if (saved && saved.saveVersion > def.saveVersion) return fail('load');

    let module: GameModule;
    try {
      module = await def.load();
    } catch (error) {
      if (mine === token) fail('load', error);
      return;
    }
    if (mine !== token) return;

    let savedState = saved?.state;
    if (saved && saved.saveVersion < def.saveVersion) {
      try {
        savedState = module.migrateSave?.(saved.state, saved.saveVersion) ?? undefined;
      } catch (error) {
        console.error(error);
        savedState = undefined;
      }
      if (savedState === undefined) {
        await storage.abandonSave(def, 'broken');
        if (mine !== token) return;
        set({ value: fresh(), oldSaveDropped: true });
      }
    }

    o.el.replaceChildren();
    let mounted: GameInstance;
    try {
      mounted = await module.mount(o.el, context(mine, savedState));
    } catch (error) {
      if (mine === token) fail('game', error);
      return;
    }
    if (mine !== token) return destroyInstance(mounted);
    instance = mounted;
    if (ended) return;
    if (pauseRequested) set({ phase: 'paused' });
    else if (def.realtime && savedState !== undefined) countDown(3);
    else run();
  }

  /** Bỏ qua lời gọi khi một lời gọi cùng loại đang chạy. */
  async function once(kind: string, task: () => Promise<void>) {
    if (destroyed || busy.has(kind)) return;
    busy.add(kind);
    try {
      await task();
    } finally {
      busy.delete(kind);
    }
  }
  const broken = () => state.phase === 'error' && state.error === 'game';

  return {
    get state() {
      return state;
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => void listeners.delete(fn);
    },
    start: () => once('start', () => open(storage.save(def.id))),
    pause() {
      if (ended) return;
      if (state.phase === 'loading') pauseRequested = true;
      if (!instance || (state.phase !== 'running' && state.phase !== 'countdown')) return;
      const target = instance;
      const mine = token;
      stopTimers();
      guard(() => target.pause());
      if (mine !== token) return;
      set({ phase: 'paused', countdown: null });
      void save();
    },
    resume() {
      if (state.phase === 'loading') pauseRequested = false;
      if (ended || !instance || state.phase !== 'paused') return;
      if (def.realtime) countDown(3);
      else run();
    },
    hasProgress() {
      const target = instance;
      if (!target || ended) return false;
      const snapshot = guard(() => target.getState());
      return snapshot !== null && snapshot !== undefined;
    },
    restart: () =>
      once('restart', async () => {
        const abandon = instance !== undefined && !ended;
        const saved = abandon ? save() : undefined;
        drop();
        set({ ...initial, value: state.value });
        if (abandon) {
          const mine = token;
          await Promise.all([saved, storage.abandonSave(def, 'user')]);
          if (mine !== token) return;
        }
        await open(undefined);
      }),
    retry: () =>
      once('retry', async () => {
        if (broken()) await open(storage.save(def.id));
      }),
    dropAndRestart: () =>
      once('dropAndRestart', async () => {
        if (!broken()) return;
        await storage.abandonSave(def, 'broken');
        await open(undefined);
      }),
    flush: save,
    async destroy() {
      if (destroyed) return;
      const saved = save();
      destroyed = true;
      drop();
      await saved;
    },
  };
}
