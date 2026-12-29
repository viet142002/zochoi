import { act } from 'preact/test-utils';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { fakeContext } from '../../core/testing/fake-ctx';
import type { GameContext, GameInstance } from '../../core/types';
import { gameModule } from './index';

// Mức Dễ, hạt giống 1, mở ô 0 trước.
const MINES = [3, 28, 40, 45, 51, 52, 60, 77, 78, 79];

let el: HTMLElement;
let ctx: GameContext;
let game: GameInstance | undefined;

beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance', 'Date'] }));
afterEach(() => {
  game?.destroy();
  game = undefined;
  document.body.replaceChildren();
  vi.useRealTimers();
});

async function mount(over: Partial<GameContext> = {}, resume = true) {
  ctx = fakeContext({ difficulty: 'easy', seed: 1, ...over });
  el = document.body.appendChild(document.createElement('div'));
  game = await gameModule.mount(el, ctx);
  if (resume) game.resume();
  return game;
}
const all = (s: string) => el.querySelectorAll<HTMLElement>(s);
const cell = (i: number) => el.querySelector<HTMLElement>(`[data-cell="${i}"]`)!;
const view = (i: number) => cell(i).getAttribute('data-view');
// Ô có nội dung thì sự kiện đến từ phần tử bên trong.
const inside = (i: number) => cell(i).firstElementChild ?? cell(i);
function fire(type: string, i: number, init: PointerEventInit = {}) {
  const e = new PointerEvent(type, {
    bubbles: true, cancelable: true, isPrimary: true, pointerId: 1, pointerType: 'touch', button: 0, ...init,
  });
  inside(i).dispatchEvent(e);
  return e;
}
const click = (i: number) => void inside(i).dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
const tap = (i: number) => {
  fire('pointerdown', i);
  fire('pointerup', i);
  click(i);
};
const hold = (i: number, ms = 400) => {
  fire('pointerdown', i);
  vi.advanceTimersByTime(ms);
};
function press(i: number, key: string, init: KeyboardEventInit = {}) {
  act(() => cell(i).focus());
  const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
  document.activeElement!.dispatchEvent(e);
  return e;
}
const button = (name: string) => [...all('button')].find((b) => b.textContent === name)!;
const winAll = () => {
  for (let i = 0; i < 80; i++) if (!MINES.includes(i) && view(i) === 'closed') click(i);
};

test('trước resume và sau pause thì không nhận nước đi', async () => {
  const g = await mount({}, false);
  tap(0);
  expect(view(0)).toBe('closed');
  g.resume();
  g.pause();
  tap(0);
  press(0, 'f');
  hold(1);
  expect([view(0), view(1)]).toEqual(['closed', 'closed']);
  expect(ctx.onSave).not.toHaveBeenCalled();
});

test('trước lần mở đầu getState là null và đồng hồ đứng ở 0', async () => {
  const g = await mount();
  vi.advanceTimersByTime(5000);
  press(5, 'f');
  expect(g.getState()).toBeNull();
  expect(ctx.onScore).not.toHaveBeenCalled();
  tap(0);
  expect(g.getState()).toMatchObject({ elapsedMs: 0, flags: [5] });
});

test('sau lần mở đầu: getState khác null, onSave được gọi, onScore gọi khi sang giây mới', async () => {
  const g = await mount();
  tap(0);
  expect(g.getState()).toMatchObject({ rows: 10, cols: 8, mines: MINES, active: 0 });
  expect(ctx.onSave).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(750);
  expect(ctx.onScore).not.toHaveBeenCalled();
  vi.advanceTimersByTime(250);
  expect(ctx.onScore).toHaveBeenCalledExactlyOnceWith(1000);
});

test('pause dừng đồng hồ, resume chạy tiếp, gọi hai lần không lỗi', async () => {
  const g = await mount();
  tap(0);
  vi.advanceTimersByTime(1000);
  g.pause();
  g.pause();
  vi.advanceTimersByTime(5000);
  expect(g.getState()).toMatchObject({ elapsedMs: 1000 });
  g.resume();
  g.resume();
  vi.advanceTimersByTime(1000);
  expect(g.getState()).toMatchObject({ elapsedMs: 2000 });
  expect(ctx.onScore).toHaveBeenCalledTimes(2);
});

test('thua: onEnd một lần với outcome lost, đồng hồ dừng, bàn hiện mìn, không nhận nước nữa', async () => {
  await mount();
  tap(0);
  vi.advanceTimersByTime(2000);
  vi.mocked(ctx.announce).mockClear();
  tap(3);
  tap(4);
  press(4, 'f');
  expect(ctx.onEnd).toHaveBeenCalledExactlyOnceWith({ value: 2000, outcome: 'lost' });
  expect([view(3), view(28), view(4)]).toEqual(['exploded', 'mine', 'closed']);
  expect(ctx.announce).not.toHaveBeenCalled();
  expect(vi.mocked(ctx.onSave)).toHaveBeenCalledTimes(1);
  vi.mocked(ctx.onScore).mockClear();
  vi.advanceTimersByTime(3000);
  expect(ctx.onScore).not.toHaveBeenCalled();
});

test('thắng: value là số nguyên mili giây đã chơi, onScore nhận cùng value ngay trước đó', async () => {
  await mount();
  tap(0);
  vi.advanceTimersByTime(3500);
  winAll();
  expect(ctx.onEnd).toHaveBeenCalledExactlyOnceWith({ value: 3500, outcome: 'won' });
  expect(ctx.onScore).toHaveBeenLastCalledWith(3500);
  const score = vi.mocked(ctx.onScore).mock.invocationCallOrder.at(-1)!;
  expect(score).toBeLessThan(vi.mocked(ctx.onEnd).mock.invocationCallOrder[0]!);
});

test('mount từ savedState: đúng bàn, đúng ô đang chọn; onScore chỉ gọi khi sang giây mới, tính tiếp từ thời gian đã lưu', async () => {
  const first = await mount();
  tap(0);
  press(5, 'f');
  vi.advanceTimersByTime(1500);
  const saved = first.getState();
  const before = [...all('[role=gridcell]')].map((c) => c.getAttribute('data-view'));
  first.destroy();
  const g = await mount({ savedState: JSON.parse(JSON.stringify(saved)) });
  expect([...all('[role=gridcell]')].map((c) => c.getAttribute('data-view'))).toEqual(before);
  expect(cell(5).tabIndex).toBe(0);
  expect(cell(5).hasAttribute('data-autofocus')).toBe(true);
  expect(g.getState()).toEqual(saved);
  expect(ctx.onScore).not.toHaveBeenCalled();
  vi.advanceTimersByTime(250);
  expect(ctx.onScore).not.toHaveBeenCalled();
  vi.advanceTimersByTime(250);
  expect(ctx.onScore).toHaveBeenCalledExactlyOnceWith(2000);
});

test('savedState hỏng làm mount bị từ chối và el rỗng', async () => {
  await expect(mount({ savedState: { rows: 3 } })).rejects.toThrow();
  expect(el.childNodes).toHaveLength(0);
});

test('destroy giữa lúc chạm giữ: el rỗng và không còn bộ đếm nào', async () => {
  const g = await mount();
  tap(0);
  fire('pointerdown', 3);
  g.destroy();
  game = undefined;
  expect(el.childNodes).toHaveLength(0);
  expect(vi.getTimerCount()).toBe(0);
});

test('chạm mở ô', async () => {
  await mount();
  tap(0);
  expect([view(0), view(2), view(79)]).toEqual(['0', expect.any(String), 'closed']);
});

test('chạm giữ 399 ms chưa cắm cờ, 400 ms thì cắm và rung 15', async () => {
  await mount();
  hold(3, 399);
  expect(view(3)).toBe('closed');
  expect(ctx.vibrate).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(view(3)).toBe('flag');
  expect(ctx.vibrate).toHaveBeenCalledExactlyOnceWith(15);
});

test('nhấc tay sau khi chạm giữ: click đi kèm bị bỏ, cả khi vừa cắm lẫn vừa gỡ cờ', async () => {
  await mount();
  for (const expected of ['flag', 'closed']) {
    hold(3);
    fire('pointerup', 3);
    click(3);
    expect(view(3)).toBe(expected);
  }
});

test('lần chạm kế tiếp sau chạm giữ hoạt động bình thường, dù trước đó không có click', async () => {
  await mount();
  hold(79);
  fire('pointerup', 79);
  tap(0);
  expect(view(0)).toBe('0');
});

test('đi quá 10 px, pointercancel hoặc ngón thứ hai hủy chạm giữ', async () => {
  await mount();
  fire('pointerdown', 3, { clientX: 0, clientY: 0 });
  fire('pointermove', 3, { clientX: 6, clientY: 9 });
  vi.advanceTimersByTime(500);
  expect(view(3)).toBe('closed');
  fire('pointerdown', 3);
  fire('pointercancel', 3);
  vi.advanceTimersByTime(500);
  expect(view(3)).toBe('closed');
  fire('pointerdown', 3);
  fire('pointerdown', 4, { isPrimary: false, pointerId: 2 });
  vi.advanceTimersByTime(500);
  click(3);
  expect([view(3), view(4)]).toEqual(['closed', 'closed']);
});

test('pause khi đang chạm giữ thì cờ không xuất hiện', async () => {
  const g = await mount();
  hold(3, 200);
  g.pause();
  vi.advanceTimersByTime(500);
  g.resume();
  vi.advanceTimersByTime(500);
  expect(view(3)).toBe('closed');
});

test('chuột trái giữ 1 giây rồi thả là mở ô, không cắm cờ', async () => {
  await mount();
  fire('pointerdown', 0, { pointerType: 'mouse' });
  vi.advanceTimersByTime(1000);
  expect(view(0)).toBe('closed');
  fire('pointerup', 0, { pointerType: 'mouse' });
  click(0);
  expect(view(0)).toBe('0');
});

test('chuột phải cắm cờ một lần và menu chuột phải bị chặn', async () => {
  await mount();
  fire('pointerdown', 3, { pointerType: 'mouse', button: 2 });
  const menu = fire('contextmenu', 3, { pointerType: 'mouse', button: 2 });
  expect(view(3)).toBe('flag');
  expect(menu.defaultPrevented).toBe(true);
});

test('contextmenu do chạm giữ trên Android không đổi cờ lần thứ hai', async () => {
  await mount();
  hold(3);
  fire('contextmenu', 3);
  expect(view(3)).toBe('flag');
});

test('chế độ Cắm cờ: chạm là cắm cờ, chạm giữ vẫn là cắm cờ, Enter vẫn mở', async () => {
  await mount();
  button('Cắm cờ').click();
  tap(3);
  expect(view(3)).toBe('flag');
  hold(4);
  fire('pointerup', 4);
  click(4);
  expect(view(4)).toBe('flag');
  press(0, 'Enter');
  expect(view(0)).toBe('0');
});

test('mũi tên phải rồi Enter ngay thì mở ô mới, không phải ô cũ', async () => {
  const g = await mount();
  press(0, 'ArrowRight');
  const e = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
  document.activeElement!.dispatchEvent(e);
  expect(document.activeElement).toBe(cell(1));
  expect(view(1)).toBe('0');
  expect(g.getState()).toMatchObject({ active: 1 });
});

test('phím F với key f, F, hoặc Process kèm code KeyF đều cắm cờ', async () => {
  await mount();
  press(1, 'f');
  press(2, 'F');
  press(3, 'Process', { code: 'KeyF' });
  expect([view(1), view(2), view(3)]).toEqual(['flag', 'flag', 'flag']);
  press(4, 'f', { ctrlKey: true });
  expect(view(4)).toBe('closed');
});

test('phím lặp của Enter và F bị bỏ qua', async () => {
  await mount();
  press(1, 'f', { repeat: true });
  press(0, 'Enter', { repeat: true });
  expect([view(0), view(1)]).toEqual(['closed', 'closed']);
});

test('Escape không bị chặn', async () => {
  await mount();
  expect(press(0, 'Escape').defaultPrevented).toBe(false);
});

test('đủ hàng và ô, nhãn đúng theo ngôn ngữ', async () => {
  await mount({ locale: 'en' });
  expect(all('[role=row]').length).toBe(10);
  expect(all('[role=gridcell]').length).toBe(80);
  expect(el.querySelector('[role=grid]')!.getAttribute('aria-label')).toBe('Minefield board');
  expect(cell(9).getAttribute('aria-label')).toBe('Row 2, column 2: closed');
});

test('dòng gợi ý hiện trước lần mở đầu, sau đó thành số mìn còn lại và mức', async () => {
  await mount();
  const info = () => el.querySelector('.do-min-info')!.textContent;
  expect(info()).toMatch(/mở ô/);
  tap(0);
  expect(info()).toContain('Còn 10 mìn');
  expect(info()).toContain('Dễ');
});

test('nút Mở và Cắm cờ có aria-pressed đúng', async () => {
  await mount();
  const pressed = () => ['Mở', 'Cắm cờ'].map((n) => button(n).getAttribute('aria-pressed'));
  expect(pressed()).toEqual(['true', 'false']);
  button('Cắm cờ').click();
  expect(pressed()).toEqual(['false', 'true']);
});

test('announce sau khi mở và sau khi đổi cờ', async () => {
  await mount();
  tap(0);
  expect(ctx.announce).toHaveBeenCalledWith('Mở 22 ô. Hàng 1, cột 1: trống');
  press(3, 'f');
  expect(ctx.announce).toHaveBeenLastCalledWith('Hàng 1, cột 4: có cờ. Còn 9 mìn');
});

test('kéo ngón tay 11 đến 15 px rồi nhả: click đi kèm không mở ô, lần chạm sau vẫn mở', async () => {
  await mount();
  fire('pointerdown', 0, { clientX: 0, clientY: 0 });
  fire('pointermove', 0, { clientX: 12, clientY: 0 });
  fire('pointerup', 0);
  click(0);
  expect(view(0)).toBe('closed');
  tap(0);
  expect(view(0)).toBe('0');
});

test('ngón thứ hai đặt ngoài bàn cũng hủy chạm giữ và lần chạm của ngón đầu', async () => {
  await mount();
  hold(3, 100);
  el.querySelector('.do-min-bar')!.dispatchEvent(
    new PointerEvent('pointerdown', { bubbles: true, isPrimary: false, pointerId: 2, pointerType: 'touch' }),
  );
  vi.advanceTimersByTime(500);
  fire('pointerup', 3);
  click(3);
  expect(view(3)).toBe('closed');
});

test.each(['pointerup', 'pointercancel'])('%s không kèm click: lần kích hoạt sau không có pointerdown vẫn mở ô', async (end) => {
  await mount();
  hold(79);
  fire(end, 79);
  vi.advanceTimersByTime(400);
  click(0); // trình đọc màn hình chỉ bắn click
  expect(view(0)).toBe('0');
});
