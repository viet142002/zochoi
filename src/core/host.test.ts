import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createHost } from './host';
import { openStorage, type Storage } from './storage';
import { fakeGame } from './testing/fake-game';
import type { Difficulty, GameDefinition, GameSave } from './types';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
});
afterEach(() => {
  vi.useRealTimers();
});

let n = 0;
async function setup(over: Partial<GameDefinition> = {}, save?: Partial<GameSave>, difficulty: Difficulty = 'easy') {
  const g = fakeGame(over);
  const storage: Storage = await openStorage({ name: `host-${++n}`, languages: ['vi-VN'] });
  if (save) {
    await storage.putSave({
      gameId: 'fake', difficulty: 'easy', saveVersion: 1, value: 30, state: { a: 1 }, updatedAt: 1, ...save,
    });
  }
  const audio = { load: vi.fn(async () => {}), play: vi.fn() };
  const vibrate = vi.fn();
  const announce = vi.fn();
  const el = document.createElement('div');
  const host = createHost({ def: g.def, difficulty, el, storage, audio, vibrate, announce, reducedMotion: false });
  return { g, storage, host, el, audio, vibrate, announce };
}
async function started(...args: Parameters<typeof setup>) {
  const s = await setup(...args);
  await s.host.start();
  return s;
}
function gate() {
  let open!: () => void;
  const promise = new Promise<void>((r) => (open = r));
  return { promise, open };
}
const mounted = (g: ReturnType<typeof fakeGame>, count = 1) => vi.waitFor(() => expect(g.instances.length).toBe(count));
const win = { value: 10, outcome: 'won' as const };

describe('bắt đầu', () => {
  test('ván mới: mount rồi resume đúng một lần', async () => {
    const { g, host } = await started();
    expect(g.last.calls).toEqual(['resume']);
    expect(host.state).toEqual({
      phase: 'running', value: 0, countdown: null, summary: null, error: null, oldSaveDropped: false,
    });
    expect(g.last.ctx).toMatchObject({ locale: 'vi', difficulty: 'easy', savedState: undefined });
  });

  test('el được làm trống trước mỗi lần mount', async () => {
    const s = await setup();
    s.el.append(document.createElement('p'), document.createElement('p'));
    await s.host.start();
    expect(s.el.children.length).toBe(1);
    await s.host.restart();
    expect(s.el.children.length).toBe(1);
  });

  test('chơi tiếp game thời gian thực thì đếm 3, 2, 1 rồi mới resume', async () => {
    const { g, host } = await started({ realtime: true }, {});
    const seen = [host.state.countdown];
    for (let i = 0; i < 2; i++) {
      vi.advanceTimersByTime(1000);
      seen.push(host.state.countdown);
    }
    expect(seen).toEqual([3, 2, 1]);
    expect(host.state.phase).toBe('countdown');
    expect(g.last.calls).toEqual([]);
    vi.advanceTimersByTime(1000);
    expect(g.last.calls).toEqual(['resume']);
    expect(host.state).toMatchObject({ phase: 'running', countdown: null });
  });

  test('chơi tiếp game theo lượt thì resume ngay', async () => {
    const { g, host } = await started({}, {});
    expect(g.last.calls).toEqual(['resume']);
    expect(host.state.phase).toBe('running');
    expect(g.last.ctx.savedState).toEqual({ a: 1 });
  });

  test('chơi tiếp dùng mức của ván dở, không dùng mức truyền vào', async () => {
    const { g, host, storage } = await started({}, { difficulty: 'hard' }, 'easy');
    expect(g.last.ctx.difficulty).toBe('hard');
    await host.restart();
    expect(g.last.ctx.difficulty).toBe('hard');
    expect(storage.record('fake', 'hard').plays).toBe(1);
  });

  test('pause trong lúc đang tải thì mount xong vẫn đứng yên', async () => {
    const { g, host } = await setup();
    const hold = gate();
    g.gate = hold.promise;
    const starting = host.start();
    await mounted(g);
    host.pause();
    hold.open();
    await starting;
    expect(host.state.phase).toBe('paused');
    expect(g.last.calls).toEqual([]);
    host.resume();
    expect(g.last.calls).toEqual(['resume']);
  });

  test('gameData đọc ghi vào meta theo game', async () => {
    const { g, storage } = await started();
    g.last.ctx.gameData.set([1, 2]);
    expect(storage.meta.gameData).toEqual({ fake: [1, 2] });
    expect(g.last.ctx.gameData.get()).toEqual([1, 2]);
  });
});

describe('giá trị và lưu', () => {
  test('pause lưu ván với value mới nhất từ onScore', async () => {
    const { g, host, storage } = await started();
    const fn = vi.fn();
    host.subscribe(fn);
    g.last.state = { a: 1 };
    g.last.ctx.onScore(42);
    expect(host.state.value).toBe(42);
    host.pause();
    expect(fn).toHaveBeenCalled();
    expect(g.last.calls).toEqual(['resume', 'pause']);
    expect(host.state.phase).toBe('paused');
    expect(storage.save('fake')).toMatchObject({ difficulty: 'easy', saveVersion: 1, value: 42, state: { a: 1 } });
    host.resume();
    expect(host.state.phase).toBe('running');
  });

  test('onSave lưu ngay trong lượt chạy đồng bộ', async () => {
    const { g, storage } = await started();
    g.last.state = { a: 2 };
    g.last.ctx.onSave();
    expect(storage.save('fake')).toMatchObject({ state: { a: 2 } });
  });

  test('chơi tiếp: state.value là value của ván dở trước khi game gọi onScore', async () => {
    const { host } = await started({}, {});
    expect(host.state.value).toBe(30);
  });

  test('chơi tiếp rồi bỏ ngay, game chưa gọi onScore: kỷ lục ghi đúng value cũ', async () => {
    const { host, storage } = await started({}, {});
    await host.restart();
    expect(storage.record('fake', 'easy').best).toBe(30);
  });

  test('getState trả null thì không tạo ván dở', async () => {
    const { g, host, storage } = await started();
    expect(host.hasProgress()).toBe(false);
    await host.flush();
    host.pause();
    expect(storage.save('fake')).toBeUndefined();
    g.last.state = { a: 1 };
    expect(host.hasProgress()).toBe(true);
  });

  test('pause trong lúc đếm ngược thì dừng đếm, resume đếm lại từ 3', async () => {
    const { g, host } = await started({ realtime: true }, {});
    vi.advanceTimersByTime(1000);
    host.pause();
    vi.advanceTimersByTime(10000);
    expect(host.state).toMatchObject({ phase: 'paused', countdown: null });
    expect(g.last.calls).not.toContain('resume');
    host.resume();
    expect(host.state).toMatchObject({ phase: 'countdown', countdown: 3 });
    vi.advanceTimersByTime(3000);
    expect(host.state.phase).toBe('running');
  });

  test('game thời gian thực tự lưu mỗi 5 giây khi đang chạy, không lưu khi đang dừng', async () => {
    const { g, host, storage } = await started({ realtime: true });
    const put = vi.spyOn(storage, 'putSave');
    g.last.state = { a: 1 };
    vi.advanceTimersByTime(4999);
    expect(put).toHaveBeenCalledTimes(0);
    vi.advanceTimersByTime(5001);
    expect(put).toHaveBeenCalledTimes(2);
    host.pause();
    put.mockClear();
    vi.advanceTimersByTime(20000);
    expect(put).toHaveBeenCalledTimes(0);
  });

  test('metric streak: value ban đầu là chuỗi hiện tại của mức', async () => {
    const s = await setup({ metric: 'streak', onAbandon: 'loss' });
    await s.storage.endGame(s.g.def, 'easy', win);
    await s.host.start();
    expect(s.host.state.value).toBe(1);
  });
});

describe('kết thúc ván', () => {
  test('onEnd ghi kỷ lục và đưa ra summary', async () => {
    const { g, host } = await started();
    g.last.ctx.onEnd(win);
    await vi.waitFor(() => expect(host.state.phase).toBe('ended'));
    expect(host.state.summary).toMatchObject({ value: 10, outcome: 'won', isNewBest: true });
    expect(host.state.value).toBe(10);
  });

  test('onEnd hai lần chỉ tính một ván', async () => {
    const { g, host, storage } = await started();
    g.last.ctx.onEnd(win);
    g.last.ctx.onEnd(win);
    await vi.waitFor(() => expect(host.state.phase).toBe('ended'));
    expect(storage.record('fake', 'easy').plays).toBe(1);
  });

  test('onSave, pause, flush sau onEnd không làm ván dở sống lại', async () => {
    const { g, host, storage } = await started({ realtime: true });
    g.last.state = { a: 1 };
    g.last.ctx.onSave();
    g.last.ctx.onEnd(win);
    g.last.ctx.onSave();
    host.pause();
    vi.advanceTimersByTime(10000);
    await host.flush();
    await vi.waitFor(() => expect(host.state.phase).toBe('ended'));
    expect(host.hasProgress()).toBe(false);
    await host.destroy();
    await storage.refresh();
    expect(storage.save('fake')).toBeUndefined();
  });

  test('sau onEnd: audio.play và vibrate vẫn chạy; onScore, announce, onError bị bỏ qua; sau destroy thì bỏ qua tất cả', async () => {
    const { g, host, storage, audio, vibrate, announce } = await started();
    const ctx = g.last.ctx;
    ctx.onEnd(win);
    await vi.waitFor(() => expect(host.state.phase).toBe('ended'));
    ctx.audio.play('x');
    ctx.vibrate(10);
    ctx.onScore(99);
    ctx.announce('x');
    ctx.onError(new Error('x'));
    expect(audio.play).toHaveBeenCalledWith('x');
    expect(vibrate).toHaveBeenCalledWith(10);
    expect(announce).not.toHaveBeenCalled();
    expect(host.state).toMatchObject({ phase: 'ended', value: 10, error: null });

    await host.destroy();
    vi.clearAllMocks();
    const end = vi.spyOn(storage, 'endGame');
    void ctx.audio.load({});
    ctx.audio.play('x');
    ctx.vibrate(10);
    ctx.onScore(1);
    ctx.onSave();
    ctx.onEnd(win);
    ctx.onError(new Error('x'));
    ctx.announce('x');
    ctx.gameData.set(1);
    for (const fn of [audio.load, audio.play, vibrate, announce, end]) expect(fn).not.toHaveBeenCalled();
    expect(storage.meta.gameData).toEqual({});
  });
});

describe('chơi lại và hủy', () => {
  test('restart ghi ván cũ theo onAbandon, destroy instance cũ, mount hạt giống khác', async () => {
    const { g, host, storage } = await started();
    const old = g.last;
    old.state = { a: 1 };
    old.ctx.onScore(7);
    await host.restart();
    expect(storage.record('fake', 'easy')).toMatchObject({ plays: 1, best: 7 });
    expect(storage.save('fake')).toBeUndefined();
    expect(old.calls).toEqual(['resume', 'destroy']);
    expect(g.last.ctx.seed).not.toBe(old.ctx.seed);
    expect(g.last.ctx.savedState).toBeUndefined();
    expect(host.state).toMatchObject({ phase: 'running', value: 0 });
  });

  test('restart sau khi ván đã kết thúc không ghi thêm ván', async () => {
    const { g, host, storage } = await started();
    g.last.state = { a: 1 };
    g.last.ctx.onEnd(win);
    await vi.waitFor(() => expect(host.state.phase).toBe('ended'));
    await host.restart();
    expect(storage.record('fake', 'easy').plays).toBe(1);
    expect(host.state).toMatchObject({ phase: 'running', summary: null });
  });

  test('gọi restart hai lần liền chỉ mount thêm một instance', async () => {
    const { g, host } = await started();
    await Promise.all([host.restart(), host.restart()]);
    expect(g.instances.length).toBe(2);
  });

  test('callback của instance cũ sau restart bị bỏ qua', async () => {
    const { g, host, storage } = await started();
    const old = g.last.ctx;
    await host.restart();
    old.onScore(99);
    old.onEnd(win);
    old.onError(new Error('x'));
    expect(host.state).toMatchObject({ phase: 'running', value: 0 });
    expect(storage.record('fake', 'easy').plays).toBe(0);
  });

  test('destroy khi mount chưa xong thì instance muộn bị destroy và không resume', async () => {
    const { g, host } = await setup();
    const hold = gate();
    g.gate = hold.promise;
    const starting = host.start();
    await mounted(g);
    await host.destroy();
    hold.open();
    await starting;
    expect(g.last.calls).toEqual(['destroy']);
  });

  test('destroy lưu rồi mới gọi instance.destroy, đúng một lần', async () => {
    const { g, host, storage } = await started();
    g.last.state = { a: 1 };
    await host.destroy();
    await host.destroy();
    expect(storage.save('fake')).toMatchObject({ state: { a: 1 } });
    expect(g.last.calls).toEqual(['resume', 'destroy']);
  });
});

describe('lỗi', () => {
  test('load lỗi thì error là load', async () => {
    const { host } = await started({ load: () => Promise.reject(new Error('mạng')) });
    expect(host.state).toMatchObject({ phase: 'error', error: 'load' });
  });

  test('mount lỗi thì error là game', async () => {
    const s = await setup();
    s.g.module.mount = () => Promise.reject(new Error('x'));
    await s.host.start();
    expect(s.host.state).toMatchObject({ phase: 'error', error: 'game' });
  });

  test('getState lỗi hoặc onError thì error là game và instance bị destroy', async () => {
    for (const break_ of ['getState', 'onError'] as const) {
      const { g, host } = await started();
      if (break_ === 'getState') {
        g.last.getState = () => {
          throw new Error('x');
        };
        g.last.ctx.onSave();
      } else g.last.ctx.onError(new Error('x'));
      expect(host.state).toMatchObject({ phase: 'error', error: 'game' });
      expect(g.last.calls).toEqual(['resume', 'destroy']);
    }
  });

  test('retry sau lỗi game mở lại từ ván đã lưu', async () => {
    const { g, host } = await started();
    g.last.state = { a: 5 };
    g.last.ctx.onSave();
    g.last.ctx.onError(new Error('x'));
    await host.retry();
    expect(g.last.ctx.savedState).toEqual({ a: 5 });
    expect(host.state).toMatchObject({ phase: 'running', error: null });
  });

  test('ván dở làm mount lỗi mãi: dropAndRestart bỏ ván đó và chạy được ván mới', async () => {
    const s = await setup({ onAbandon: 'loss' }, {});
    const mount = s.g.module.mount;
    s.g.module.mount = (el, ctx) => (ctx.savedState ? Promise.reject(new Error('hỏng')) : mount(el, ctx));
    await s.host.start();
    await s.host.retry();
    expect(s.host.state.phase).toBe('error');
    await s.host.dropAndRestart();
    expect(s.host.state.phase).toBe('running');
    expect(s.storage.save('fake')).toBeUndefined();
    expect(s.storage.record('fake', 'easy').plays).toBe(0);
  });

  test('saveVersion cũ: migrateSave được gọi với phiên bản cũ và kết quả thành savedState', async () => {
    const s = await setup({ saveVersion: 3 }, { saveVersion: 1 });
    const migrate = vi.fn(() => ({ b: 2 }));
    s.g.module.migrateSave = migrate;
    await s.host.start();
    expect(migrate).toHaveBeenCalledWith({ a: 1 }, 1);
    expect(s.g.last.ctx.savedState).toEqual({ b: 2 });
    expect(s.host.state).toMatchObject({ value: 30, oldSaveDropped: false });
  });

  test('migrateSave trả null, ném lỗi hoặc không có: abandonSave broken, ván mới cùng mức, oldSaveDropped là true', async () => {
    const cases = [
      () => null,
      () => {
        throw new Error('x');
      },
      undefined,
    ];
    for (const migrate of cases) {
      const s = await setup({ saveVersion: 2 }, { difficulty: 'hard' });
      s.g.module.migrateSave = migrate;
      const abandon = vi.spyOn(s.storage, 'abandonSave');
      await s.host.start();
      expect(abandon).toHaveBeenCalledWith(s.g.def, 'broken');
      expect(s.g.last.ctx).toMatchObject({ difficulty: 'hard', savedState: undefined });
      expect(s.host.state).toMatchObject({ phase: 'running', value: 0, oldSaveDropped: true });
    }
  });

  test('saveVersion mới hơn bản đang chạy: error là load và ván dở còn nguyên', async () => {
    const { g, host, storage } = await started({}, { saveVersion: 2 });
    expect(host.state).toMatchObject({ phase: 'error', error: 'load' });
    expect(g.instances.length).toBe(0);
    await host.destroy();
    expect(storage.save('fake')).toMatchObject({ saveVersion: 2, state: { a: 1 } });
  });
});

test('ván lưu là bản sao: game sửa tiếp đối tượng đã trả thì ván đã lưu không đổi', async () => {
  const { g, host, storage } = await started();
  const live = { board: [1] };
  g.last.getState = () => live;
  await host.flush();
  live.board.push(2);
  expect(storage.save('fake')!.state).toEqual({ board: [1] });
});
