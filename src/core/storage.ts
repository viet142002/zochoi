import { openDB, type IDBPDatabase, type IDBPTransaction } from 'idb';
import { detectLocale } from '../i18n';
import { applyEnd, emptyRecord, type EndSummary } from './records';
import type { Difficulty, GameDefinition, GameRecord, GameSave, Outcome, Settings } from './types';

export interface Meta {
  helpSeen: Record<string, true>;
  lastDifficulty: Record<string, Difficulty>;
  gameData: Record<string, unknown>;
  lastBackupAt: number | null;
  installHintDismissed: boolean;
}

export interface Storage {
  readonly available: boolean; // false: chỉ giữ trong bộ nhớ
  readonly settings: Settings; // mặc định trộn với phần đã lưu
  readonly storedSettings: Partial<Settings>; // chỉ phần người chơi đã chọn
  readonly meta: Meta;
  records(): GameRecord[]; // chỉ mức đã có ván
  record(gameId: string, difficulty: Difficulty): GameRecord; // chưa có thì trả emptyRecord
  saves(): GameSave[]; // mới nhất trước
  save(gameId: string): GameSave | undefined;
  subscribe(fn: () => void): () => void;
  putSave(save: GameSave): Promise<void>;
  endGame(def: GameDefinition, difficulty: Difficulty, result: { value: number; outcome: Outcome }): Promise<EndSummary>;
  abandonSave(def: GameDefinition, reason: 'user' | 'broken'): Promise<void>;
  setSetting<K extends keyof Settings>(key: K, value: Settings[K]): Promise<void>;
  setMeta(patch: Partial<Meta>): Promise<void>;
  clearRecords(): Promise<void>; // chỉ xóa bảng records
  merge(next: { records: GameRecord[]; saves: GameSave[]; settings: Partial<Settings> }): Promise<void>; // ghi đè theo khóa, một transaction
  refresh(): Promise<void>; // đọc lại từ IndexedDB
}

const STORES = ['records', 'saves', 'settings', 'meta'];
type Tx = IDBPTransaction<unknown, string[], 'readwrite'>;

const recordKey = (gameId: string, difficulty: Difficulty) => `${gameId}/${difficulty}`;

async function readAll(db: IDBPDatabase) {
  const tx = db.transaction(STORES, 'readonly');
  const entries = async (name: string) => {
    const store = tx.objectStore(name);
    const [keys, values] = await Promise.all([store.getAllKeys(), store.getAll()]);
    return Object.fromEntries(keys.map((k, i) => [String(k), values[i]]));
  };
  const [records, saves, settings, meta] = await Promise.all([
    tx.objectStore('records').getAll() as Promise<GameRecord[]>,
    tx.objectStore('saves').getAll() as Promise<GameSave[]>,
    entries('settings'),
    entries('meta'),
    tx.done,
  ]);
  delete meta.schemaVersion;
  return { records, saves, settings: settings as Partial<Settings>, meta: meta as Partial<Meta> };
}

export async function openStorage(
  o: { name?: string; timeoutMs?: number; languages?: readonly string[]; onVersionChange?(): void } = {},
): Promise<Storage> {
  const records = new Map<string, GameRecord>();
  const saves = new Map<string, GameSave>();
  const listeners = new Set<() => void>();
  let stored: Partial<Settings> = {};
  let meta: Meta = { helpSeen: {}, lastDifficulty: {}, gameData: {}, lastBackupAt: null, installHintDismissed: false };
  let db: IDBPDatabase | undefined;
  let available = true;
  let changes = 0; // tăng sau mỗi lần bộ nhớ đổi, để refresh biết bản vừa đọc đã cũ

  const notify = () => {
    changes++;
    listeners.forEach((fn) => fn());
  };
  // Sau một lỗi ghi, database cũ hơn bộ nhớ: không đọc hay ghi nó nữa để khỏi đè lẫn nhau.
  const fail = () => {
    available = false;
    notify();
  };
  const live = () => (available ? db : undefined);

  const fill = (data: Awaited<ReturnType<typeof readAll>>) => {
    records.clear();
    saves.clear();
    for (const r of data.records) records.set(recordKey(r.gameId, r.difficulty), r);
    for (const s of data.saves) saves.set(s.gameId, s);
    stored = data.settings;
    meta = { ...meta, ...data.meta };
  };

  const connect = () =>
    openDB(o.name ?? 'zochoi', 1, {
      upgrade(d, _old, _new, tx) {
        d.createObjectStore('records', { keyPath: ['gameId', 'difficulty'] });
        d.createObjectStore('saves', { keyPath: 'gameId' });
        d.createObjectStore('settings');
        d.createObjectStore('meta');
        void tx.objectStore('meta').put(1, 'schemaVersion');
      },
      blocking(_current, _blocked, event) {
        (event.target as IDBDatabase).close();
        fail();
        o.onVersionChange?.();
      },
    });

  /** Mở trong hạn timeoutMs. Mở xong muộn thì đóng lại để không chặn lần nâng database sau. */
  async function openInTime(load: (opened: IDBPDatabase) => Promise<void> = async () => {}): Promise<IDBPDatabase> {
    let timedOut = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const opening = (async () => {
      const opened = await connect();
      if (!timedOut) await load(opened);
      if (timedOut) opened.close();
      return opened;
    })();
    try {
      return await Promise.race([
        opening,
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => {
            timedOut = true;
            reject(new Error('timeout'));
          }, o.timeoutMs ?? 3000);
        }),
      ]);
    } finally {
      clearTimeout(timer);
    }
  }

  try {
    let data: Awaited<ReturnType<typeof readAll>> | undefined;
    db = await openInTime(async (opened) => {
      data = await readAll(opened);
    });
    fill(data!);
  } catch {
    available = false;
  }

  // iOS có thể đóng kết nối bất cứ lúc nào. Khi đó transaction() ném InvalidStateError.
  const isLost = (target: IDBPDatabase, error: unknown) => {
    if ((error as Error | undefined)?.name === 'InvalidStateError') return true;
    try {
      target.transaction('meta'); // rỗng, tự commit
      return false;
    } catch {
      return true;
    }
  };
  let reopening: Promise<void> | undefined;
  /** Mở lại kết nối đã mất; các thao tác cùng gặp lỗi dùng chung một lần mở, giữ nguyên thứ tự. */
  const reopen = (dead: IDBPDatabase) => {
    if (db !== dead) return Promise.resolve();
    return (reopening ??= openInTime()
      .then((opened) => void (db = opened))
      .finally(() => (reopening = undefined)));
  };
  /** true: đã mở lại, người gọi chạy lại thao tác một lần. */
  const recover = async (target: IDBPDatabase, error: unknown) => {
    if (!available || !isLost(target, error)) return false;
    try {
      await reopen(target);
      return available;
    } catch {
      return false;
    }
  };

  /** Chạy trong một transaction ghi. undefined: không ghi được, người gọi dùng bộ nhớ. */
  async function write<T>(
    stores: string[],
    run: (tx: Tx) => T | Promise<T>,
    retry = true,
  ): Promise<{ value: T } | undefined> {
    const target = live();
    if (!target) return undefined;
    let tx: Tx | undefined;
    try {
      tx = target.transaction(stores, 'readwrite');
      tx.done.catch(() => {});
      const value = await run(tx);
      await tx.done;
      return { value };
    } catch (error) {
      try {
        tx?.abort();
      } catch {
        // transaction đã kết thúc
      }
      if (retry && (await recover(target, error))) return write(stores, run, false);
      fail();
      return undefined;
    }
  }
  // Lỗi của từng request làm tx.done bị từ chối, nên chỉ cần nuốt Promise riêng của nó.
  const put = (tx: Tx, store: string, value: unknown, key?: IDBValidKey) =>
    void tx.objectStore(store).put(value, key).catch(() => {});

  const storage: Storage = {
    get available() {
      return available;
    },
    get settings(): Settings {
      return {
        locale: detectLocale(o.languages ?? navigator.languages),
        theme: 'system',
        sound: true,
        vibration: true,
        quality3d: 'auto',
        ...stored,
      };
    },
    get storedSettings() {
      return { ...stored };
    },
    get meta() {
      return meta;
    },
    records: () => [...records.values()].filter((r) => r.plays > 0),
    record: (gameId, difficulty) => records.get(recordKey(gameId, difficulty)) ?? emptyRecord(gameId, difficulty),
    saves: () => [...saves.values()].sort((a, b) => b.updatedAt - a.updatedAt),
    save: (gameId) => saves.get(gameId),
    subscribe(fn) {
      listeners.add(fn);
      return () => void listeners.delete(fn);
    },

    async putSave(save) {
      saves.set(save.gameId, save);
      // Không await gì trước lệnh put: phải kịp ghi khi trang bị ẩn.
      const written = write(['saves'], (tx) => put(tx, 'saves', save));
      notify();
      await written;
    },

    async endGame(def, difficulty, result) {
      const before = saves.get(def.id);
      const now = Date.now();
      const written = await write(['records', 'saves'], async (tx) => {
        const current: GameRecord | undefined = await tx.objectStore('records').get([def.id, difficulty]);
        const summary = applyEnd(current ?? emptyRecord(def.id, difficulty), def, result, now);
        put(tx, 'records', summary.record);
        await tx.objectStore('saves').delete(def.id);
        return summary;
      });
      const summary = written?.value ?? applyEnd(storage.record(def.id, difficulty), def, result, now);
      records.set(recordKey(def.id, difficulty), summary.record);
      // Ván mới lưu trong lúc chờ thì giữ lại.
      if (saves.get(def.id) === before) saves.delete(def.id);
      notify();
      return summary;
    },

    async abandonSave(def, reason) {
      const before = saves.get(def.id);
      const now = Date.now();
      const settle = (save: GameSave, current: GameRecord | undefined) => {
        // Ván hỏng không phải lỗi của người chơi nên không tính thua.
        if (def.onAbandon === 'discard' || (def.onAbandon === 'loss' && reason === 'broken')) return undefined;
        const result =
          def.onAbandon === 'loss'
            ? { value: 0, outcome: 'lost' as const }
            : { value: save.value, outcome: 'ended' as const };
        return applyEnd(current ?? emptyRecord(def.id, save.difficulty), def, result, now).record;
      };
      const written = await write(['records', 'saves'], async (tx) => {
        const save: GameSave | undefined = await tx.objectStore('saves').get(def.id);
        if (!save) return undefined;
        const next = settle(save, await tx.objectStore('records').get([def.id, save.difficulty]));
        if (next) put(tx, 'records', next);
        await tx.objectStore('saves').delete(def.id);
        return next;
      });
      const next = written ? written.value : before && settle(before, records.get(recordKey(def.id, before.difficulty)));
      if (next) records.set(recordKey(next.gameId, next.difficulty), next);
      if (saves.get(def.id) === before) saves.delete(def.id);
      notify();
    },

    async setSetting(key, value) {
      stored = { ...stored, [key]: value };
      const written = write(['settings'], (tx) => put(tx, 'settings', value, key));
      notify();
      await written;
    },

    async setMeta(patch) {
      meta = { ...meta, ...patch };
      const written = write(['meta'], (tx) => {
        for (const [key, value] of Object.entries(patch)) put(tx, 'meta', value, key);
      });
      notify();
      await written;
    },

    async clearRecords() {
      await write(['records'], (tx) => tx.objectStore('records').clear());
      records.clear();
      notify();
    },

    async merge(next) {
      await write(STORES, (tx) => {
        for (const r of next.records) put(tx, 'records', r);
        for (const s of next.saves) put(tx, 'saves', s);
        for (const [key, value] of Object.entries(next.settings)) put(tx, 'settings', value, key);
      });
      for (const r of next.records) records.set(recordKey(r.gameId, r.difficulty), r);
      for (const s of next.saves) saves.set(s.gameId, s);
      stored = { ...stored, ...next.settings };
      notify();
    },

    async refresh() {
      let retry = true;
      for (;;) {
        const target = live();
        if (!target) return;
        const seen = changes;
        try {
          const data = await readAll(target);
          if (!available) return;
          if (seen !== changes) continue; // bộ nhớ đổi trong lúc đọc: đọc lại
          fill(data);
          notify();
          return;
        } catch (error) {
          if (!retry || !(await recover(target, error))) return fail();
          retry = false;
        }
      }
    },
  };
  return storage;
}
