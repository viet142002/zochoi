import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { contrast } from '../../core/testing/contrast';
import { fakeContext } from '../../core/testing/fake-ctx';
import type { Difficulty } from '../../core/types';
import { COLORS } from './colors';
import { CELLS, COLS, type GameState } from './logic';
import { SOUNDS } from './sounds';
import { createView } from './view';

let frames: Map<number, FrameRequestCallback>;
let clock = 0;
let resized: () => void;
let el: HTMLElement;
let size: { w: number; h: number };
let fillRect: ReturnType<typeof vi.fn>;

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
  fillRect = vi.fn();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    new Proxy({}, { get: (_, name) => (name === 'fillRect' ? fillRect : () => {}) }) as CanvasRenderingContext2D);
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

const at = (row: number, col: number) => row * COLS + col;
/** Rắn thẳng trên hàng 10, đầu ở cột `head`, hướng phải. */
const saved = (head = 8, extra: Partial<GameState> = {}): GameState => ({
  phase: 'play', snake: Array.from({ length: 7 }, (_, i) => at(10, head - i)), dir: 'right', food: 0, obstacles: [], rng: 1,
  ...extra,
});

function mountWith(savedState?: unknown, difficulty: Difficulty = 'easy') {
  const ctx = fakeContext({ difficulty, savedState });
  const game = createView(el, ctx);
  const root = el.querySelector<HTMLElement>('.ran-san-moi-root')!;
  const hint = root.querySelector<HTMLElement>('.ran-san-moi-hint')!;
  return { game, ctx, root, hint };
}

const state = (game: { getState(): unknown }) => game.getState() as GameState;
const pointer = (root: HTMLElement, type: string, clientX: number, clientY: number, o: PointerEventInit = {}) =>
  root.dispatchEvent(new PointerEvent(type, {
    bubbles: true, pointerId: 1, pointerType: 'touch', button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX, clientY, ...o,
  }));
const swipeUp = (root: HTMLElement, pointerId = 1) => {
  pointer(root, 'pointerdown', 100, 300, { pointerId });
  pointer(root, 'pointermove', 100, 250, { pointerId });
};
const key = (root: HTMLElement, k: string, o: KeyboardEventInit = {}) => {
  const event = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...o });
  root.dispatchEvent(event);
  return event;
};
const played = (ctx: ReturnType<typeof fakeContext>) => vi.mocked(ctx.audio.play).mock.calls.map(([name]) => name);
/** Sau `ms` thì đầu rắn lệch bao nhiêu hàng so với hàng 10. */
const rows = (game: { getState(): unknown }) => Math.floor(state(game).snake[0]! / COLS) - 10;

test('ván mới: getState null, gợi ý hiện, chạy 2 giây rắn vẫn đứng yên', () => {
  const { game, ctx, root, hint } = mountWith();
  expect(ctx.audio.load).toHaveBeenCalledExactlyOnceWith(SOUNDS);
  game.resume();
  tick(2000);
  expect(game.getState()).toBeNull();
  expect(root.dataset.phase).toBe('ready');
  expect(hint.hidden).toBe(false);
  expect(hint.textContent).toBe('Vuốt hoặc bấm phím mũi tên để bắt đầu');
});

test('phím mũi tên đầu tiên bắt đầu ván: gợi ý ẩn, data-phase là play, getState khác null', () => {
  const { game, root, hint } = mountWith();
  game.resume();
  key(root, 'ArrowUp');
  expect(hint.hidden).toBe(true);
  expect(root.dataset.phase).toBe('play');
  expect(state(game)).toMatchObject({ phase: 'play', dir: 'up' });
});

test('ván dở: getState() bằng đúng ván đã lưu ngay sau mount, trước resume(); không gọi onScore, onSave', () => {
  const { game, ctx } = mountWith(JSON.parse(JSON.stringify(saved())));
  expect(game.getState()).toEqual(saved());
  expect(ctx.onScore).not.toHaveBeenCalled();
  expect(ctx.onSave).not.toHaveBeenCalled();
});

test('ván dở hỏng: createView ném và el vẫn trống', () => {
  expect(() => mountWith({ phase: 'play' })).toThrow('ran-san-moi');
  expect(el.childNodes).toHaveLength(0);
});

test('trước resume() và sau pause(): phím và vuốt không có tác dụng', () => {
  const { game, root } = mountWith(saved());
  const tryBoth = () => {
    key(root, 'ArrowUp');
    swipeUp(root);
    pointer(root, 'pointerup', 100, 250);
    game.resume();
    tick(650);
    expect(rows(game)).toBe(0);
  };
  tryBoth();
  game.pause();
  tryBoth();
});

test('vuốt 25 px thì rẽ, 24 px thì chưa', () => {
  const { game, root } = mountWith();
  game.resume();
  pointer(root, 'pointerdown', 100, 300);
  pointer(root, 'pointermove', 100, 276);
  expect(root.dataset.phase).toBe('ready');
  pointer(root, 'pointermove', 100, 275);
  expect(state(game).dir).toBe('up');
});

test('ngón 1 tì yên, ngón 2 vuốt lên: rắn rẽ lên', () => {
  const { game, root } = mountWith(saved());
  game.resume();
  pointer(root, 'pointerdown', 10, 500, { pointerId: 9 });
  swipeUp(root, 2);
  tick(650);
  expect(rows(game)).toBe(-1);
});

test('ngón đặt trước resume() rồi kéo lên sau resume(): rắn rẽ lên', () => {
  const { game, root } = mountWith(saved());
  pointer(root, 'pointerdown', 100, 300);
  game.resume();
  pointer(root, 'pointermove', 100, 298);
  pointer(root, 'pointermove', 100, 250);
  tick(650);
  expect(rows(game)).toBe(-1);
});

test('một lần kéo lên rồi sang trái không nhấc tay: hai lần rẽ', () => {
  const { game, root } = mountWith(saved());
  game.resume();
  swipeUp(root);
  pointer(root, 'pointermove', 60, 250);
  tick(850);
  expect(state(game).dir).toBe('left');
  expect(state(game).snake[0]).toBe(at(9, 7));
});

test('pointercancel rồi vuốt bằng ngón mới vẫn rẽ được', () => {
  const { game, root } = mountWith(saved());
  game.resume();
  pointer(root, 'pointerdown', 100, 300);
  pointer(root, 'pointercancel', 100, 300);
  swipeUp(root, 2);
  tick(650);
  expect(rows(game)).toBe(-1);
});

test('chuột rê không bấm nút thì không rẽ; giữ nút trái và kéo thì rẽ', () => {
  const { game, root } = mountWith();
  game.resume();
  const mouse = { pointerType: 'mouse' };
  pointer(root, 'pointermove', 100, 300, { ...mouse, buttons: 0 });
  pointer(root, 'pointermove', 100, 200, { ...mouse, buttons: 0 });
  pointer(root, 'pointermove', 100, 100, { ...mouse, buttons: 2 }); // nút phải
  expect(root.dataset.phase).toBe('ready');
  pointer(root, 'pointerdown', 100, 300, mouse);
  pointer(root, 'pointermove', 100, 250, mouse);
  expect(state(game).dir).toBe('up');
});

test('Alt, Ctrl, Meta kèm mũi tên: không rẽ và không preventDefault; mũi tên thường thì có preventDefault', () => {
  const { game, root } = mountWith();
  game.resume();
  for (const mod of ['altKey', 'ctrlKey', 'metaKey']) {
    expect(key(root, 'ArrowUp', { [mod]: true }).defaultPrevented).toBe(false);
  }
  expect(root.dataset.phase).toBe('ready');
  expect(key(root, 'Escape').defaultPrevented).toBe(false);
  expect(key(root, 'ArrowUp').defaultPrevented).toBe(true);
});

test('keydown lặp (repeat) bị bỏ qua nhưng vẫn preventDefault', () => {
  const { game, root } = mountWith();
  game.resume();
  expect(key(root, 'ArrowUp', { repeat: true }).defaultPrevented).toBe(true);
  expect(root.dataset.phase).toBe('ready');
});

test('rẽ rồi pause() trước khi hết bước: resume() xong rắn đi thẳng theo hướng cũ', () => {
  const { game, root } = mountWith(saved());
  game.resume();
  key(root, 'ArrowUp');
  game.pause();
  game.resume();
  tick(650);
  expect(state(game).snake[0]).toBe(at(10, 9));
});

test('pause(): getState() không đổi sau đó, không còn khung hình nào chờ; resume() cần đủ một bước mới đi', () => {
  const { game } = mountWith(saved());
  game.resume();
  tick(200);
  game.pause();
  const before = game.getState();
  expect(frames.size).toBe(0);
  clock += 60_000;
  game.resume();
  tick(600); // nghỉ 400 ms sau đếm ngược, rồi một bước Dễ ở 4 điểm là 212 ms
  expect(game.getState()).toEqual(before);
  tick(20);
  expect(game.getState()).not.toEqual(before);
});

test('ván dở cạnh tường: rẽ 300 ms sau resume() vẫn kịp', () => {
  const { game, root } = mountWith(saved(14), 'medium');
  game.resume();
  tick(300);
  key(root, 'ArrowUp');
  tick(300);
  expect(state(game).snake[0]).toBe(at(9, 14));
});

test('đổi kích thước khi đang dừng: canvas được vẽ lại, getState() không đổi', () => {
  const { game, root } = mountWith(saved());
  const canvas = root.querySelector('canvas')!;
  expect([canvas.width, canvas.height]).toEqual([360, 480]);
  const before = game.getState();
  fillRect.mockClear();
  size = { w: 720, h: 240 };
  resized();
  expect(fillRect).toHaveBeenCalled();
  expect([canvas.width, canvas.height, canvas.style.width]).toEqual([180, 240, '180px']);
  expect(game.getState()).toEqual(before);
});

test('ăn mồi: onScore(5) đúng một lần, kêu eat', () => {
  const { game, ctx } = mountWith(saved(8, { food: at(10, 9) }));
  game.resume();
  tick(650);
  expect(ctx.onScore).toHaveBeenCalledExactlyOnceWith(5);
  expect(played(ctx)).toEqual(['eat']);
  expect(ctx.vibrate).toHaveBeenCalledExactlyOnceWith(10);
});

test('đụng tường ở Trung bình: onEnd({ value: 4, outcome: "ended" }) đúng một lần, gọi trước âm over; getState null; resume() không chạy lại', () => {
  const { game, ctx, root } = mountWith(saved(12), 'medium');
  game.resume();
  tick(1000);
  expect(ctx.onEnd).toHaveBeenCalledExactlyOnceWith({ value: 4, outcome: 'ended' });
  expect(played(ctx)).toEqual(['over']);
  expect(vi.mocked(ctx.onEnd).mock.invocationCallOrder[0]!)
    .toBeLessThan(vi.mocked(ctx.audio.play).mock.invocationCallOrder[0]!);
  expect(ctx.vibrate).toHaveBeenCalledExactlyOnceWith(60);
  expect(root.dataset.phase).toBe('over');
  expect(game.getState()).toBeNull();
  game.resume();
  expect(frames.size).toBe(0);
});

test('lấp kín lưới: onEnd value 297, kêu full chứ không kêu over', () => {
  const path = Array.from({ length: CELLS }, (_, i) => {
    const row = Math.floor(i / COLS);
    return at(row, row % 2 ? COLS - 1 - (i % COLS) : i % COLS);
  });
  const { game, ctx } = mountWith(saved(8, { snake: path.slice(0, 299).reverse(), dir: 'left', food: path[299]! }), 'medium');
  game.resume();
  tick(600);
  expect(ctx.onEnd).toHaveBeenCalledExactlyOnceWith({ value: 297, outcome: 'ended' });
  expect(played(ctx)).toEqual(['full']);
});

test('destroy(): el trống, không còn khung hình nào chờ', () => {
  const { game, root } = mountWith(saved());
  const canvas = root.querySelector('canvas')!;
  game.resume();
  game.destroy();
  expect(el.childNodes).toHaveLength(0);
  expect(frames.size).toBe(0);
  expect(canvas.width).toBe(0);
});

test('màu: body, head, food, rock, crash, wall đạt tương phản 3 với cả field và field2; eye đạt 3 với head', () => {
  for (const name of ['body', 'head', 'food', 'rock', 'crash', 'wall'] as const) {
    for (const field of [COLORS.field, COLORS.field2]) expect(contrast(COLORS[name], field), name).toBeGreaterThanOrEqual(3);
  }
  expect(contrast(COLORS.eye, COLORS.head)).toBeGreaterThanOrEqual(3);
});
