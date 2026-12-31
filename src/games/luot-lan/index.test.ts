import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { fakeContext } from '../../core/testing/fake-ctx';
import type { GameContext } from '../../core/types';
import { PARAMS } from './difficulty';
import { gameModule } from './index';
import { newRun, type RunState } from './logic';
import { SOUNDS } from './sounds';

const scene = vi.hoisted(() => ({
  draws: [] as { state: RunState; ahead: number; fall: number }[],
  destroyed: 0,
  onError: (_: unknown) => {},
}));

vi.mock('./scene', () => ({
  createLaneScene: (el: HTMLElement, o: { onError(e: unknown): void }) => {
    scene.onError = o.onError;
    const canvas = el.appendChild(document.createElement('canvas'));
    return {
      draw: (state: RunState, d: { ahead: number; fall: number }) =>
        void scene.draws.push({ state: structuredClone(state), ahead: d.ahead, fall: d.fall }),
      destroy: () => {
        scene.destroyed++;
        canvas.remove();
      },
    };
  },
}));

let frames = 0; // số khung hình đang được đặt lịch
beforeEach(() => {
  scene.draws = [];
  scene.destroyed = 0;
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'setTimeout'] });
  const request = requestAnimationFrame;
  const cancel = cancelAnimationFrame;
  const pending = new Set<number>();
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    const id = request((t) => {
      pending.delete(id);
      frames = pending.size;
      cb(t);
    });
    frames = pending.add(id).size;
    return id;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => {
    cancel(id);
    pending.delete(id);
    frames = pending.size;
  });
  frames = 0;
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const run = (ms: number) => vi.advanceTimersByTime(ms);

async function start(over: Partial<GameContext> = {}) {
  const ctx = fakeContext({ seed: 8, difficulty: 'easy', ...over });
  const el = document.createElement('div');
  const game = await gameModule.mount(el, ctx);
  const state = () => game.getState() as RunState;
  const key = (k: string, o: KeyboardEventInit = {}) => {
    const event = new KeyboardEvent('keydown', { key: k, cancelable: true, bubbles: true, ...o });
    el.dispatchEvent(event);
    return event;
  };
  const pointer = (type: string, id: number, x: number, y: number) => el.dispatchEvent(
    new PointerEvent(type, { pointerId: id, isPrimary: id === 1, clientX: x, clientY: y, button: 0 }),
  );
  const swipeRight = (id = 1) => {
    pointer('pointerdown', id, 100, 100);
    pointer('pointermove', id, 140, 100);
    pointer('pointerup', id, 140, 100);
  };
  /** Làn đang vẽ: đổi lệnh chỉ hiện ở khung kế tiếp. */
  const lane = () => scene.draws.at(-1)!.state.lane;
  return { ctx, el, game, state, key, pointer, swipeRight, lane };
}

test('mount vẽ đúng một khung và chưa chạy cho đến khi resume', async () => {
  const { game, ctx } = await start();
  run(1000);
  expect(scene.draws).toHaveLength(1);
  expect(scene.draws[0]).toMatchObject({ ahead: 0, fall: 0, state: { distance: 0 } });
  expect(frames).toBe(0);
  expect(ctx.onScore).not.toHaveBeenCalled();
  game.destroy();
});

test('pause dừng vòng lặp; pause và resume gọi lặp được', async () => {
  const { game, state } = await start();
  game.resume();
  game.resume();
  run(1000);
  expect(frames).toBe(1);
  game.pause();
  game.pause();
  expect(frames).toBe(0);
  const at = state().distance;
  run(1000);
  expect(state().distance).toBe(at);
  game.resume();
  run(500);
  expect(state().distance).toBeGreaterThan(at);
  game.destroy();
});

test('pause vẽ lại đúng trạng thái được lưu, không kèm phần bước lẻ', async () => {
  const { game, state } = await start();
  game.resume();
  run(1010);
  game.pause();
  expect(scene.draws.at(-1)).toMatchObject({ ahead: 0, state: state() });
  game.destroy();
});

test('khung hình bị khựng 5 giây chỉ đi tối đa 0,1 giây', async () => {
  let frame: FrameRequestCallback = () => {};
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => ((frame = cb), 1));
  const { game } = await start();
  game.resume();
  frame(0);
  frame(5000);
  expect(scene.draws.at(-1)!.state.distance).toBeCloseTo(1, 1);
  game.destroy();
});

test('onScore chỉ gọi khi số mét nguyên đổi, và không gọi trong mount hay resume của ván chơi tiếp', async () => {
  const saved = { ...newRun(8, PARAMS.easy), distance: 30.5 };
  const { game, ctx } = await start({ savedState: saved });
  game.resume();
  expect(ctx.onScore).not.toHaveBeenCalled();
  run(1000);
  const values = vi.mocked(ctx.onScore).mock.calls.map(([v]) => v);
  expect(values[0]).toBe(31);
  expect(values).toEqual(values.map((_, i) => 31 + i));
  game.destroy();
});

test('getState là null khi chưa đủ 1 m, sau đó là bản sao không bị ván đang chạy sửa', async () => {
  const { game, state } = await start();
  expect(game.getState()).toBeNull();
  game.resume();
  run(50);
  expect(game.getState()).toBeNull();
  run(1000);
  const copy = state();
  const at = copy.distance;
  run(500);
  expect(copy.distance).toBe(at);
  expect(state().distance).toBeGreaterThan(at);
  game.destroy();
});

test('đứng yên: onEnd đúng một lần với value 47 và outcome ended, sau onScore cuối', async () => {
  const { game, ctx } = await start();
  game.resume();
  run(8000);
  expect(ctx.onEnd).toHaveBeenCalledExactlyOnceWith({ value: 47, outcome: 'ended' });
  expect(ctx.onScore).toHaveBeenLastCalledWith(47);
  expect(vi.mocked(ctx.onScore).mock.invocationCallOrder.at(-1))
    .toBeLessThan(vi.mocked(ctx.onEnd).mock.invocationCallOrder[0]!);
  game.destroy();
});

test('khi đâm: onScore cuối, onEnd, rồi mới tới âm crash và rung 60 ms', async () => {
  const order: string[] = [];
  const { game, ctx } = await start({
    onEnd: vi.fn(() => void order.push('onEnd')),
    audio: { load: vi.fn(async () => {}), play: vi.fn((name: string) => void order.push(name)) },
    vibrate: vi.fn((ms: number) => void order.push(`rung ${ms}`)),
  });
  vi.mocked(ctx.onScore).mockImplementation((v) => void (v === 47 && order.push('onScore 47')));
  game.resume();
  run(8000);
  expect(order).toEqual(['onScore 47', 'onEnd', 'crash', 'rung 60']);
  game.destroy();
});

test('mount nạp SOUNDS mà không chờ; nhảy phát jump', async () => {
  const load = vi.fn(() => new Promise<void>(() => {}));
  const { game, ctx, key } = await start({ audio: { load, play: vi.fn() } });
  expect(load).toHaveBeenCalledWith(SOUNDS);
  game.resume();
  key('ArrowUp');
  expect(ctx.audio.play).toHaveBeenCalledExactlyOnceWith('jump');
  game.destroy();
});

test('onError của cảnh gọi onSave rồi onError', async () => {
  const { game, ctx } = await start();
  const error = new Error('mất context');
  scene.onError(error);
  expect(ctx.onError).toHaveBeenCalledWith(error);
  expect(vi.mocked(ctx.onSave).mock.invocationCallOrder[0])
    .toBeLessThan(vi.mocked(ctx.onError).mock.invocationCallOrder[0]!);
  game.destroy();
});

test('sau khi đâm, vòng lặp dừng trong 0,3 giây; getState là null; resume không chạy lại', async () => {
  const { game, ctx } = await start();
  game.resume();
  while (!vi.mocked(ctx.onEnd).mock.calls.length) run(16);
  run(340); // 0,3 giây và tối đa hai khung lẻ
  expect(frames).toBe(0);
  expect(scene.draws.at(-1)!.fall).toBe(1);
  expect(game.getState()).toBeNull();
  game.resume();
  expect(frames).toBe(0);
  game.destroy();
});

test('ArrowRight sang phải một làn; giữ phím (repeat) không sang thêm', async () => {
  const { game, key, lane } = await start();
  game.resume();
  key('ArrowLeft');
  key('ArrowRight');
  key('ArrowRight', { repeat: true });
  run(50);
  expect(lane()).toBe(1);
  game.destroy();
});

test('phím và vuốt bị bỏ qua khi đang dừng và sau khi đâm', async () => {
  const { game, ctx, key, swipeRight, lane } = await start();
  key('ArrowRight');
  swipeRight();
  game.resume();
  run(50);
  expect(lane()).toBe(1);
  game.pause();
  key('ArrowRight');
  swipeRight();
  game.resume();
  run(50);
  expect(lane()).toBe(1);
  run(8000);
  expect(ctx.onEnd).toHaveBeenCalled();
  key('ArrowUp');
  swipeRight();
  expect(ctx.audio.play).not.toHaveBeenCalledWith('jump');
  expect(lane()).toBe(1);
  game.destroy();
});

test('ngón tì yên trên màn không cản ngón thứ hai vuốt', async () => {
  const { game, pointer, swipeRight, lane } = await start();
  game.resume();
  pointer('pointerdown', 1, 20, 500);
  swipeRight(2);
  run(50);
  expect(lane()).toBe(2);
  pointer('pointermove', 1, -20, 500); // ngón tì sau đó vẫn là một lần vuốt riêng
  run(50);
  expect(lane()).toBe(1);
  pointer('pointermove', 1, -90, 500); // mỗi lần chạm chỉ một lệnh
  run(50);
  expect(lane()).toBe(1);
  game.destroy();
});

test('phím mũi tên trái, phải, lên bị preventDefault; Escape thì không', async () => {
  const { game, key } = await start();
  game.resume();
  for (const k of ['ArrowLeft', 'ArrowRight', 'ArrowUp']) expect(key(k).defaultPrevented).toBe(true);
  expect(key('Escape').defaultPrevented).toBe(false);
  expect(key('ArrowLeft', { altKey: true }).defaultPrevented).toBe(false); // Alt+Trái: quay lại trang
  game.destroy();
});

test('gợi ý hiện ở ván mới, mất sau thao tác đầu tiên, không hiện ở ván chơi tiếp', async () => {
  const fresh = await start();
  const hint = () => fresh.el.querySelector<HTMLElement>('.luot-lan-hint');
  expect(hint()!.hidden).toBe(false);
  fresh.game.resume();
  fresh.key('ArrowUp');
  expect(hint()!.hidden).toBe(true);
  fresh.game.destroy();
  const resumed = await start({ savedState: newRun(8, PARAMS.easy) });
  expect(resumed.el.querySelector('.luot-lan-hint')).toBeNull();
  resumed.game.destroy();
});

test('savedState hỏng thì mount bị từ chối và el rỗng', async () => {
  const el = document.createElement('div');
  await expect(gameModule.mount(el, fakeContext({ savedState: { distance: 'x' } }))).rejects.toThrow();
  expect(el.childNodes).toHaveLength(0);
});

test('destroy gỡ mọi sự kiện, gọi scene.destroy và để el rỗng', async () => {
  const { game, el, ctx, key } = await start();
  const removed = vi.spyOn(el, 'removeEventListener');
  game.resume();
  run(100);
  game.destroy();
  expect(scene.destroyed).toBe(1);
  expect(el.childNodes).toHaveLength(0);
  expect(frames).toBe(0);
  expect(removed.mock.calls.map(([type]) => type).sort())
    .toEqual(['keydown', 'pointercancel', 'pointerdown', 'pointerleave', 'pointermove', 'pointerup']);
  expect(key('ArrowUp').defaultPrevented).toBe(false);
  expect(ctx.audio.play).not.toHaveBeenCalled();
});
