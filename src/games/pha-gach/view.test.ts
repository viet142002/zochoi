import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { fakeContext } from '../../core/testing/fake-ctx';
import type { Difficulty } from '../../core/types';
import { PARAMS } from './difficulty';
import { gameModule } from './index';
import { createGame, type GameState } from './logic';
import { SOUNDS } from './sounds';
import { createView } from './view';

let frames: Map<number, FrameRequestCallback>;
let clock = 0;
let resized: () => void;
let el: HTMLElement;
let size: { w: number; h: number };

beforeEach(() => {
  frames = new Map();
  let next = 0;
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => (frames.set(++next, cb), next));
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
  vi.stubGlobal('ResizeObserver', class {
    constructor(cb: () => void) { resized = cb; }
    observe() {}
    disconnect() {}
  });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext')
    .mockReturnValue(new Proxy({}, { get: () => () => {} }) as CanvasRenderingContext2D);
  HTMLElement.prototype.setPointerCapture = () => {};
  el = document.body.appendChild(document.createElement('div'));
  size = { w: 360, h: 560 };
  Object.defineProperty(el, 'clientWidth', { get: () => size.w });
  Object.defineProperty(el, 'clientHeight', { get: () => size.h });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

/** Chạy `ms` thời gian, mỗi khung 1/60 giây. */
function tick(ms: number) {
  const run = () => {
    const due = [...frames.values()];
    frames.clear();
    due.forEach((cb) => cb(clock));
  };
  run(); // khung đầu sau start() chỉ ghi mốc thời gian
  for (let left = ms; left > 1e-6; left -= 1000 / 60) {
    clock += 1000 / 60;
    run();
  }
}

function mountWith(savedState?: unknown, difficulty: Difficulty = 'medium') {
  const ctx = fakeContext({ difficulty, savedState });
  const game = createView(el, ctx);
  const root = el.querySelector<HTMLElement>('.pha-gach-root')!;
  return { game, ctx, root };
}

/** Ván đã có điểm: getState() khác null nên đọc được thanh đỡ. */
const saved = (extra: Partial<GameState> = {}): GameState => ({ ...createGame(PARAMS.medium, 1), score: 10, ...extra });
const flying = (ball: GameState['ball'], extra: Partial<GameState> = {}) => saved({ phase: 'play', ball, ...extra });
const losing = { x: 20, y: 485, vx: 0, vy: 280 };
const calm = { x: 180, y: 300, vx: 0, vy: -280 }; // còn lâu mới chạm gì
const bricks = (...on: number[]) => Array.from({ length: 48 }, (_, i) => +on.includes(i));

const state = (game: { getState(): unknown }) => game.getState() as GameState;
const phase = (root: HTMLElement) => root.dataset.phase;
const pointer = (root: HTMLElement, type: string, clientX: number, o: PointerEventInit = {}) =>
  root.dispatchEvent(new PointerEvent(type, {
    bubbles: true, pointerId: 1, pointerType: 'touch', button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX, ...o,
  }));
const key = (root: HTMLElement, type: 'keydown' | 'keyup', k: string, o: KeyboardEventInit = {}) => {
  const event = new KeyboardEvent(type, { key: k, code: k === ' ' ? 'Space' : k, bubbles: true, cancelable: true, ...o });
  root.dispatchEvent(event);
  return event;
};

test('chưa thả bóng thì getState là null, thả rồi thì có trạng thái', () => {
  const { game, root } = mountWith();
  expect(game.getState()).toBeNull();
  expect(phase(root)).toBe('serve');
  expect(root.textContent).toContain('3 mạng');
  expect(root.textContent).toContain('Bàn 1');
  game.resume();
  key(root, 'keydown', ' ');
  expect(phase(root)).toBe('play');
  expect(state(game).phase).toBe('play');
});

test('trước resume, phím cách và kéo không có tác dụng', () => {
  const { game, root } = mountWith(saved());
  key(root, 'keydown', ' ');
  pointer(root, 'pointerdown', 50);
  pointer(root, 'pointermove', 90);
  pointer(root, 'pointerup', 90);
  expect(state(game)).toMatchObject({ phase: 'serve', paddleX: 180 });
});

test('kéo ngón tay 40 px sang phải thì thanh đỡ đi 40 đơn vị, dù chạm ở đâu', () => {
  const { game, root } = mountWith(saved());
  game.resume();
  pointer(root, 'pointerdown', 20);
  expect(state(game).paddleX).toBe(180);
  pointer(root, 'pointermove', 60);
  expect(state(game).paddleX).toBe(220);
  expect(state(game).ball.x).toBe(220);
});

test('chuột đi tới x = 100 thì thanh đỡ tới 100 mà không cần nhấn nút', () => {
  const { game, root } = mountWith(saved());
  game.resume();
  pointer(root, 'pointermove', 100, { pointerType: 'mouse', buttons: 0 });
  expect(state(game).paddleX).toBe(100);
});

test('chạm rồi nhấc khi bóng đang chờ thì thả bóng; pointercancel thì không', () => {
  const { game, root } = mountWith();
  game.resume();
  pointer(root, 'pointerdown', 50);
  pointer(root, 'pointercancel', 50);
  pointer(root, 'pointerup', 50);
  expect(phase(root)).toBe('serve');
  pointer(root, 'pointerdown', 50);
  pointer(root, 'pointerup', 50);
  expect(phase(root)).toBe('play');
});

test('chạm từ lúc bóng đang bay, mất bóng, rồi nhấc: phase vẫn là serve', () => {
  const { game, root } = mountWith(flying(losing));
  game.resume();
  pointer(root, 'pointerdown', 50);
  tick(50);
  expect(phase(root)).toBe('serve');
  pointer(root, 'pointerup', 50);
  expect(phase(root)).toBe('serve');
});

test('chạm lúc bóng chờ, thả bằng phím, mất bóng, rồi nhấc: bóng mới vẫn nằm yên', () => {
  const { game, root } = mountWith();
  game.resume();
  pointer(root, 'pointerdown', 50);
  key(root, 'keydown', ' ');
  pointer(root, 'pointermove', 400); // thanh đỡ sang phải, để bóng rơi
  tick(5000);
  expect(state(game).lives).toBe(2);
  pointer(root, 'pointerup', 400);
  expect(phase(root)).toBe('serve');
});

test('ngón thứ hai không làm thanh đỡ nhảy', () => {
  const { game, root } = mountWith(saved());
  game.resume();
  pointer(root, 'pointerdown', 50);
  pointer(root, 'pointerdown', 300, { pointerId: 2 });
  pointer(root, 'pointermove', 301, { pointerId: 2 });
  expect(state(game).paddleX).toBe(181);
  pointer(root, 'pointermove', 60);
  expect(state(game).paddleX).toBe(191);
});

test('ngón tì yên trên màn không chặn ngón kéo, đặt trước hay sau đều được', () => {
  const { game, root } = mountWith(saved());
  game.resume();
  pointer(root, 'pointerdown', 10, { pointerId: 9 }); // ngón tì đặt trước
  pointer(root, 'pointerdown', 100);
  pointer(root, 'pointermove', 120);
  pointer(root, 'pointerdown', 350, { pointerId: 10 }); // ngón tì đặt giữa lúc kéo
  pointer(root, 'pointermove', 130);
  expect(state(game).paddleX).toBe(210);
});

test('giữ mũi tên phải 200 ms thì thanh đỡ đi khoảng 100 đơn vị; thả phím thì dừng', () => {
  const { game, root } = mountWith(saved());
  game.resume();
  key(root, 'keydown', 'ArrowRight');
  tick(200);
  expect(state(game).paddleX).toBeCloseTo(280);
  key(root, 'keyup', 'ArrowRight');
  tick(200);
  expect(state(game).paddleX).toBeCloseTo(280);
});

test('giữ mũi tên rồi pause, resume: thanh đỡ đứng yên; blur cũng vậy', () => {
  const { game, root } = mountWith(saved());
  game.resume();
  key(root, 'keydown', 'ArrowRight');
  game.pause();
  game.resume();
  tick(200);
  expect(state(game).paddleX).toBe(180);
  key(root, 'keydown', 'ArrowRight');
  root.dispatchEvent(new FocusEvent('blur'));
  tick(200);
  expect(state(game).paddleX).toBe(180);
});

test('ngón tay đặt sẵn trước resume vẫn kéo được sau resume', () => {
  const { game, root } = mountWith(saved());
  pointer(root, 'pointerdown', 50);
  game.resume();
  pointer(root, 'pointermove', 100);
  pointer(root, 'pointermove', 140);
  expect(state(game).paddleX).toBe(220);
  pointer(root, 'pointerup', 140);
  expect(phase(root)).toBe('serve'); // lần kéo này không được thả bóng
});

test('Alt cùng mũi tên trái không bị chặn và không di chuyển thanh đỡ', () => {
  const { game, root } = mountWith(saved());
  game.resume();
  const event = key(root, 'keydown', 'ArrowLeft', { altKey: true });
  tick(200);
  expect(event.defaultPrevented).toBe(false);
  expect(state(game).paddleX).toBe(180);
});

test('mũi tên và phím cách bị preventDefault, Escape thì không', () => {
  const { game, root } = mountWith();
  game.resume();
  for (const k of ['ArrowLeft', 'ArrowRight', ' ']) expect(key(root, 'keydown', k).defaultPrevented).toBe(true);
  expect(key(root, 'keydown', 'Escape').defaultPrevented).toBe(false);
});

test('phá gạch gọi onScore với điểm mới', () => {
  const { game, ctx } = mountWith(flying({ x: 22.5, y: 71, vx: 0, vy: -280 }, { bricks: bricks(0, 47) }));
  game.resume();
  tick(30);
  expect(ctx.onScore).toHaveBeenCalledExactlyOnceWith(20);
});

test('mất bóng: announce “Mất bóng. Còn 2 mạng.” và vibrate(60)', () => {
  const { game, ctx, root } = mountWith(flying(losing));
  game.resume();
  tick(30);
  expect(ctx.announce).toHaveBeenCalledExactlyOnceWith('Mất bóng. Còn 2 mạng.');
  expect(ctx.vibrate).toHaveBeenCalledExactlyOnceWith(60);
  expect(root.textContent).toContain('2 mạng');
});

test('phá viên cuối: announce “Sang bàn 2.”', () => {
  const { game, ctx, root } = mountWith(flying({ x: 22.5, y: 71, vx: 0, vy: -280 }, { bricks: bricks(0) }));
  game.resume();
  tick(30);
  expect(ctx.announce).toHaveBeenCalledExactlyOnceWith('Sang bàn 2.');
  expect(root.textContent).toContain('Bàn 2');
  expect(phase(root)).toBe('serve');
});

test('mất mạng cuối gọi onEnd một lần với điểm và ended, không còn khung hình nào chờ', () => {
  const { game, ctx, root } = mountWith(flying(losing, { lives: 1 }));
  game.resume();
  tick(100);
  expect(ctx.onEnd).toHaveBeenCalledExactlyOnceWith({ value: 10, outcome: 'ended' });
  expect(phase(root)).toBe('over');
  expect(frames.size).toBe(0);
  expect(game.getState()).toBeNull();
  game.resume();
  expect(frames.size).toBe(0);
});

test('khôi phục ván giữa lúc bóng bay: getState giống hệt trước resume, không gọi onScore', () => {
  const before = flying(calm);
  const { game, ctx } = mountWith(JSON.parse(JSON.stringify(before)));
  expect(game.getState()).toEqual(before);
  expect(ctx.onScore).not.toHaveBeenCalled();
});

test('tạm dừng rồi chơi tiếp sau lâu: bóng không nhảy, không chạy khi đang dừng', () => {
  const { game } = mountWith(flying(calm));
  game.resume();
  tick(100);
  const y = state(game).ball.y;
  expect(y).toBeCloseTo(300 - 28);
  game.pause();
  expect(frames.size).toBe(0);
  clock += 60_000;
  game.resume();
  tick(0);
  expect(state(game).ball.y).toBe(y);
});

test('trạng thái hỏng làm mount bị từ chối', async () => {
  const ctx = fakeContext({ savedState: { board: 1 } });
  await expect(gameModule.mount(el, ctx)).rejects.toThrow();
  expect(el.childNodes).toHaveLength(0);
});

test('đổi kích thước el: canvas đổi cỡ, trạng thái không đổi', () => {
  const { game, root } = mountWith(flying(calm));
  const canvas = root.querySelector('canvas')!;
  expect([canvas.width, canvas.height]).toEqual([360, 480]);
  const before = game.getState();
  size = { w: 720, h: 272 };
  resized();
  expect([canvas.width, canvas.height, canvas.style.width]).toEqual([180, 240, '180px']);
  expect(game.getState()).toEqual(before);
});

test('pixel ratio 3 thì canvas chỉ gấp đôi kích thước CSS', () => {
  vi.stubGlobal('devicePixelRatio', 3);
  const { root } = mountWith();
  const canvas = root.querySelector('canvas')!;
  expect([canvas.width, canvas.style.width]).toEqual([720, '360px']);
});

test('destroy gỡ hết: không còn khung hình, canvas cỡ 0, sự kiện không còn tác dụng', () => {
  const { game, ctx, root } = mountWith(flying(losing));
  const canvas = root.querySelector('canvas')!;
  game.resume();
  game.destroy();
  expect(frames.size).toBe(0);
  expect(canvas.width).toBe(0);
  expect(el.childNodes).toHaveLength(0);
  tick(100);
  expect(ctx.announce).not.toHaveBeenCalled();
});

const played = (ctx: ReturnType<typeof fakeContext>) => vi.mocked(ctx.audio.play).mock.calls.map(([name]) => name);

test('mount nạp SOUNDS; phá gạch phát brick, mất bóng phát lost', () => {
  const a = mountWith(flying({ x: 22.5, y: 71, vx: 0, vy: -280 }, { bricks: bricks(0, 47) }));
  expect(a.ctx.audio.load).toHaveBeenCalledExactlyOnceWith(SOUNDS);
  a.game.resume();
  tick(30);
  expect(played(a.ctx)).toEqual(['brick']);
  a.game.destroy();
  const b = mountWith(flying(losing));
  b.game.resume();
  tick(30);
  expect(played(b.ctx)).toEqual(['lost']);
});

test('mất mạng cuối cũng phát lost, sau onEnd', () => {
  const { game, ctx } = mountWith(flying(losing, { lives: 1 }));
  game.resume();
  tick(30);
  expect(played(ctx)).toEqual(['lost']);
  expect(vi.mocked(ctx.onEnd).mock.invocationCallOrder[0]!)
    .toBeLessThan(vi.mocked(ctx.audio.play).mock.invocationCallOrder[0]!);
});

test('nhiều sự kiện brick trong một khung chỉ phát một lần', () => {
  // Bóng đi lên trúng viên hàng đầu, bật xuống trúng viên hàng ba, gọn trong một khung 0,1 giây.
  const { game, ctx } = mountWith(flying({ x: 22.5, y: 79, vx: 0, vy: -280 }, { bricks: bricks(0, 16, 47) }));
  game.resume();
  tick(0);
  clock += 100;
  const due = [...frames.values()];
  frames.clear();
  due.forEach((cb) => cb(clock));
  expect(state(game).score).toBe(30);
  expect(played(ctx)).toEqual(['brick']);
});
