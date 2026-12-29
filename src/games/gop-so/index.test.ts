import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { fakeContext } from '../../core/testing/fake-ctx';
import type { GameContext, GameInstance } from '../../core/types';
import { gameModule } from './index';
import { SOUNDS } from './sounds';

let el: HTMLElement;
let ctx: GameContext;
let game: GameInstance;

async function open(over: Partial<GameContext> = {}, resume = true) {
  game?.destroy();
  ctx = fakeContext(over);
  game = await gameModule.mount(el, ctx);
  if (resume) game.resume();
  el.querySelector<HTMLElement>('[data-autofocus]')!.focus();
}
beforeEach(async () => {
  el = document.body.appendChild(document.createElement('div'));
  await open();
});
afterEach(() => {
  game.destroy();
  document.body.replaceChildren();
});

function press(key: string, init: KeyboardEventInit = {}) {
  const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
  (el.contains(document.activeElement) ? document.activeElement! : el).dispatchEvent(e);
  return e;
}
function swipeLeft() {
  const at = (type: string, x: number) =>
    el.dispatchEvent(new PointerEvent(type, { pointerId: 1, isPrimary: true, clientX: x, clientY: 0, bubbles: true }));
  at('pointerdown', 100);
  at('pointermove', 40);
  at('pointerup', 40);
}
const undoButton = () => el.querySelector<HTMLElement>('.gop-so-undo')!;
const dirButton = () => el.querySelector<HTMLElement>('.gop-so-dirs button')!; // Sang trái
const label = (n: number) => el.querySelectorAll('[role=gridcell]')[n]!.getAttribute('aria-label');
const state = (cells: number[], over = {}) => ({
  cells: [...cells, ...Array(16 - cells.length).fill(0)],
  score: 0, rng: 1, undosLeft: 3, reachedGoal: false, history: [], ...over,
});
const calls = () => vi.mocked(ctx.onSave).mock.calls.length;

test('getState là null trước nước đầu tiên, khác null sau đó', () => {
  expect(game.getState()).toBeNull();
  press('ArrowLeft');
  expect(game.getState()).not.toBeNull();
});

test('một nước: gọi onSave một lần, announce nói ô mới, không gọi onScore khi điểm không đổi', () => {
  press('ArrowLeft');
  expect(ctx.onSave).toHaveBeenCalledTimes(1);
  expect(ctx.announce).toHaveBeenLastCalledWith('Ô mới: 2 ở hàng 4, cột 4.');
  expect(ctx.onScore).not.toHaveBeenCalled();
  expect(label(15)).toBe('Hàng 4, cột 4: 2');
});

test('vuốt và nút hướng cũng đi được', () => {
  swipeLeft();
  expect(calls()).toBe(1);
  press('ArrowUp');
  dirButton().click();
  expect(calls()).toBe(3);
});

test('nước có gộp: onScore nhận tổng điểm, announce bắt đầu bằng “Cộng 4 điểm.”', () => {
  for (const k of ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown']) press(k);
  expect(ctx.onScore).toHaveBeenLastCalledWith(4);
  expect(ctx.announce).toHaveBeenCalledWith(expect.stringMatching(/^Cộng 4 điểm\. Ô mới: /));
  expect(ctx.vibrate).toHaveBeenLastCalledWith(10);
});

test('nước không hợp lệ: không onSave, không onScore, announce noMove', async () => {
  await open({ savedState: state([2, 4]) });
  press('ArrowLeft');
  expect(ctx.onSave).not.toHaveBeenCalled();
  expect(ctx.onScore).not.toHaveBeenCalled();
  expect(ctx.announce).toHaveBeenLastCalledWith('Không ô nào dịch chuyển.');
});

test('không nhận phím, vuốt, nút hướng hay Hoàn tác trước resume và sau pause', async () => {
  const tryAll = () => {
    press('ArrowLeft');
    swipeLeft();
    dirButton().click();
    undoButton().click();
  };
  const saved = state([0, 2], { history: [{ cells: state([2]).cells, score: 0, rng: 1 }] });
  await open({ savedState: saved }, false);
  tryAll();
  expect(ctx.onSave).not.toHaveBeenCalled();
  game.resume();
  game.pause();
  tryAll();
  expect(ctx.onSave).not.toHaveBeenCalled();
  expect(game.getState()).toEqual(saved);
});

test('giữ phím (repeat) không đi nước nhưng vẫn preventDefault', () => {
  expect(press('ArrowLeft', { repeat: true }).defaultPrevented).toBe(true);
  expect(ctx.onSave).not.toHaveBeenCalled();
});

test.each(['altKey', 'ctrlKey', 'metaKey'])('%s kèm mũi tên: không đi nước và không preventDefault', (mod) => {
  expect(press('ArrowLeft', { [mod]: true }).defaultPrevented).toBe(false);
  expect(ctx.onSave).not.toHaveBeenCalled();
});

test('Escape, phím chữ, phím cách không bị preventDefault', () => {
  for (const k of ['Escape', 'a', ' ', 'toString']) expect(press(k).defaultPrevented).toBe(false);
});

test('bốn phím bắn liền trong cùng một lượt đều được tính', () => {
  for (const k of ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown']) press(k);
  expect(ctx.onSave).toHaveBeenCalledTimes(4);
});

test('hoàn tác: onScore nhận điểm cũ, onSave được gọi, announce “Đã lùi một nước.”', async () => {
  await open({ savedState: state([2, 2]) });
  press('ArrowLeft');
  expect(ctx.onScore).toHaveBeenLastCalledWith(4);
  undoButton().click();
  expect(ctx.onScore).toHaveBeenLastCalledWith(0);
  expect(ctx.onSave).toHaveBeenCalledTimes(2);
  expect(ctx.announce).toHaveBeenLastCalledWith('Đã lùi một nước.');
  expect(label(1)).toBe('Hàng 1, cột 2: 2');
  expect(undoButton().textContent).toContain('còn 2');
});

test('dùng hết lượt khi focus ở nút Hoàn tác thì phím mũi tên vẫn đi được', () => {
  for (const k of ['ArrowLeft', 'ArrowUp', 'ArrowRight']) press(k);
  undoButton().focus();
  for (let i = 0; i < 4; i++) undoButton().click();
  expect(ctx.onSave).toHaveBeenCalledTimes(6);
  expect(document.activeElement).toBe(undoButton());
  press('ArrowLeft');
  expect(ctx.onSave).toHaveBeenCalledTimes(7);
});

test('hết nước: onEnd ngay, không onSave, các phím sau bị bỏ qua', async () => {
  const cells = [0, 8, 16, 32, 16, 32, 64, 128, 32, 64, 128, 256, 64, 128, 256, 512];
  await open({ savedState: state(cells, { score: 100, undosLeft: 0 }) });
  press('ArrowLeft');
  press('ArrowRight');
  undoButton().click();
  expect(ctx.onEnd).toHaveBeenCalledExactlyOnceWith({ value: 100, outcome: 'ended' });
  expect(ctx.onSave).not.toHaveBeenCalled();
  expect(ctx.announce).not.toHaveBeenCalled();
});

test('đạt 2048: announce có câu goal, rung 40 ms, ván chưa kết thúc', async () => {
  await open({ savedState: state([1024, 1024]) });
  press('ArrowLeft');
  expect(ctx.announce).toHaveBeenLastCalledWith(expect.stringContaining('Đạt 2048 rồi!'));
  expect(ctx.vibrate).toHaveBeenLastCalledWith(40);
  expect(ctx.onEnd).not.toHaveBeenCalled();
});

describe('ván dở', () => {
  test('mở ván dở không gọi onScore trong mount và resume, getState giữ nguyên ván', async () => {
    const saved = state([2, 4], { score: 8 });
    await open({ savedState: saved });
    expect(ctx.onScore).not.toHaveBeenCalled();
    expect(game.getState()).toEqual(saved);
  });

  test('ván dở hỏng làm mount bị từ chối và không để lại gì', async () => {
    const other = document.createElement('div');
    await expect(gameModule.mount(other, fakeContext({ savedState: { cells: [] } }))).rejects.toThrow();
    expect(other.childNodes).toHaveLength(0);
  });
});

test('sau destroy, phím và vuốt trên el không gọi ctx', () => {
  game.destroy();
  press('ArrowLeft');
  swipeLeft();
  expect(ctx.onSave).not.toHaveBeenCalled();
  expect(ctx.announce).not.toHaveBeenCalled();
});

describe('âm thanh', () => {
  test('mount nạp SOUNDS; nước có gộp phát merge đúng một lần dù gộp nhiều cặp; nước không gộp thì im', async () => {
    expect(ctx.audio.load).toHaveBeenCalledWith(SOUNDS);
    await open({ savedState: state([2, 2, 4, 4, 0, 2]) });
    press('ArrowLeft');
    expect(ctx.audio.play).toHaveBeenCalledExactlyOnceWith('merge');
    await open({ savedState: state([0, 2]) });
    press('ArrowLeft');
    expect(ctx.audio.play).not.toHaveBeenCalled();
  });

  test('đạt 2048 phát goal thay cho merge', async () => {
    await open({ savedState: state([1024, 1024]) });
    press('ArrowLeft');
    expect(ctx.audio.play).toHaveBeenCalledExactlyOnceWith('goal');
  });

  test('mount không chờ audio.load', async () => {
    await open({ audio: { load: () => new Promise<void>(() => {}), play: vi.fn() } });
    expect(el.querySelector('[role=grid]')).not.toBeNull();
  });
});

test('hoàn tác dựng ô mới hoàn toàn, kể cả hai lần liền: không ô nào giữ phần tử cũ để trượt', () => {
  const nodes = () => [...el.querySelectorAll('.gop-so-tile')];
  for (const k of ['ArrowLeft', 'ArrowUp', 'ArrowRight']) press(k);
  for (let i = 0; i < 2; i++) {
    const before = nodes();
    undoButton().click();
    const after = nodes();
    expect(after.length).toBeGreaterThan(0);
    expect(after.filter((n) => before.includes(n))).toEqual([]);
  }
});

test('kéo chuột bắt đầu và kết thúc trên nút Hoàn tác chỉ đi một nước, không hoàn tác', async () => {
  await open({ savedState: state([0, 2], { history: [{ cells: state([2]).cells, score: 0, rng: 1 }] }) });
  const fire = (type: string, x: number) =>
    undoButton().dispatchEvent(new PointerEvent(type, { pointerId: 1, isPrimary: true, clientX: x, clientY: 0, bubbles: true }));
  const click = (detail: number) =>
    undoButton().dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail }));
  fire('pointerdown', 100);
  fire('pointermove', 40);
  fire('pointerup', 40);
  click(1);
  expect(ctx.onSave).toHaveBeenCalledTimes(1);
  expect(undoButton().textContent).toContain('còn 3');
  click(0); // Enter trên nút sau khi vuốt vẫn chạy
  expect(undoButton().textContent).toContain('còn 2');
  fire('pointerdown', 100);
  fire('pointerup', 100);
  press('ArrowLeft');
  click(1); // lần bấm thường sau đó cũng chạy
  expect(undoButton().textContent).toContain('còn 1');
});
