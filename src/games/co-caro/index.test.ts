import { act } from 'preact/test-utils';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { fakeContext } from '../../core/testing/fake-ctx';
import type { GameContext, GameInstance } from '../../core/types';
import { FakeWorker } from './fake-worker';
import { gameModule } from './index';
import { SIZE } from './logic';

let el: HTMLElement;
let ctx: GameContext;
let game: GameInstance;

async function open(over: Partial<GameContext> = {}, resume = true) {
  game?.destroy();
  FakeWorker.instances = [];
  ctx = fakeContext(over);
  await act(async () => {
    game = await gameModule.mount(el, ctx);
  });
  if (resume) await run(() => game.resume());
}
beforeEach(async () => {
  vi.stubGlobal('Worker', FakeWorker);
  el = document.body.appendChild(document.createElement('div'));
  await open();
});
afterEach(() => {
  game.destroy();
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

const run = (fn: () => void) => act(() => fn());
const cell = (row: number, col: number) => el.querySelector<HTMLElement>(`[data-cell="${row * SIZE + col}"]`)!;
const button = () => el.querySelector<HTMLElement>('button')!;
const click = (target: HTMLElement) => run(() => target.click());
/** Bấm hai lần: ngắm rồi đặt. */
const place = async (row: number, col: number) => {
  await click(cell(row, col));
  await click(cell(row, col));
};
const press = (target: HTMLElement, key: string, init: KeyboardEventInit = {}) =>
  run(() => void target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })));
const focus = (target: HTMLElement) => run(() => target.focus());
const worker = () => FakeWorker.instances.at(-1)!;
const reply = (data: { cell: number; rng: number }) => run(() => worker().onmessage!({ data }));
const moves = () => (game.getState() as { moves: number[] } | null)?.moves ?? [];
const aimed = () => [...el.querySelectorAll('.co-caro-aim')];
const at = (row: number, col: number) => row * SIZE + col;
const saved = (list: number[]) => ({ savedState: { moves: list, rng: 1 } });
/** X có 4 quân ở hàng 8, tới lượt X. */
const FOUR = [at(7, 3), 0, at(7, 4), 2, at(7, 5), 4, at(7, 6), 6];

test('mount xong chưa nhận nước đi, sau resume mới nhận', async () => {
  await open({}, false);
  await place(7, 7);
  await press(cell(7, 7), 'Enter');
  expect(game.getState()).toBeNull();
  await run(() => game.resume());
  await place(7, 7);
  expect(moves()).toEqual([112]);
});
test('chưa có nước nào thì getState trả null', () => {
  expect(game.getState()).toBeNull();
});
test('bấm lần đầu chỉ ngắm, bấm lại thì đặt X và lưu', async () => {
  await click(cell(7, 7));
  expect(game.getState()).toBeNull();
  expect(ctx.announce).toHaveBeenCalledWith('Đang ngắm hàng 8, cột 8. Chạm lại để đặt.');
  expect(el.querySelector('.co-caro-status')!.textContent).toBe('Ngắm hàng 8, cột 8');
  await click(cell(7, 7));
  expect(game.getState()).toEqual({ moves: [112], rng: 1 });
  expect(ctx.onSave).toHaveBeenCalledTimes(1);
  expect(ctx.vibrate).toHaveBeenCalledWith(10);
  expect(el.querySelector('.co-caro-status')!.textContent).toBe('Máy đang nghĩ…');
});
test('bấm ô khác thì chuyển chỗ ngắm, không đặt', async () => {
  await click(cell(7, 7));
  await click(cell(7, 8));
  expect(game.getState()).toBeNull();
  expect(aimed()).toEqual([cell(7, 8)]);
});
test('ngắm rồi bấm nút Đặt quân thì đặt', async () => {
  expect(button().getAttribute('aria-disabled')).toBe('true');
  await click(button());
  expect(game.getState()).toBeNull();
  await click(cell(7, 7));
  expect(button().getAttribute('aria-disabled')).toBe('false');
  await click(button());
  await click(button());
  expect(moves()).toEqual([112]);
});
test('Enter đặt ngay tại ô đang focus mà không cần ngắm', async () => {
  await focus(cell(7, 7));
  await press(cell(7, 7), 'Enter', { repeat: true });
  expect(game.getState()).toBeNull();
  await press(cell(7, 7), 'Enter');
  expect(moves()).toEqual([112]);
});
test('bấm mũi tên sau khi ngắm thì bỏ ngắm', async () => {
  await click(cell(7, 7));
  await press(cell(7, 7), 'ArrowRight');
  expect(aimed()).toEqual([]);
});
test('mũi tên phải rồi Enter ngay, trước khi vẽ lại: đặt ở ô mới, không phải ô cũ', async () => {
  await focus(cell(7, 7));
  await run(() => {
    cell(7, 7).dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    (document.activeElement as HTMLElement).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  });
  expect(moves()).toEqual([at(7, 8)]);
});
test('Enter khi focus ở nút Đặt quân không đặt thêm quân ở bàn', async () => {
  await click(cell(7, 7));
  await press(button(), 'Enter');
  expect(game.getState()).toBeNull();
});
test('máy trả lời: có quân O, lưu lần hai, rng mới, đọc nước đi', async () => {
  await place(7, 7);
  await reply({ cell: 113, rng: 99 });
  expect(game.getState()).toEqual({ moves: [112, 113], rng: 99 });
  expect(ctx.onSave).toHaveBeenCalledTimes(2);
  expect(ctx.announce).toHaveBeenLastCalledWith('Máy đặt hàng 8, cột 9. Đến lượt bạn.');
  expect(cell(7, 8).classList).toContain('co-caro-o');
});
test('máy thắng thì không đọc Đến lượt bạn khi ván còn đang chơi', async () => {
  await open(saved([0, at(7, 3), 2, at(7, 4), 4, at(7, 5), 6, at(7, 6), 8]));
  await reply({ cell: at(7, 7), rng: 2 });
  // Khung bỏ qua announce sau onEnd, nên câu đọc phải đến sau.
  const [end] = vi.mocked(ctx.onEnd).mock.invocationCallOrder;
  const [said] = vi.mocked(ctx.announce).mock.invocationCallOrder;
  expect(said).toBeGreaterThan(end!);
});
test('khi máy đang nghĩ thì bấm hai lần vào ô khác chỉ ngắm, không đặt', async () => {
  await place(7, 7);
  await place(3, 3);
  await click(button());
  await press(cell(3, 3), 'Enter');
  expect(moves()).toEqual([112]);
  expect(worker().posted).toHaveLength(1);
});
test('máy đặt đúng ô đang ngắm thì bỏ ngắm', async () => {
  await place(7, 7);
  await click(cell(7, 8));
  await reply({ cell: 113, rng: 2 });
  expect(aimed()).toEqual([]);
  expect(button().getAttribute('aria-disabled')).toBe('true');
});
test('pause khi máy đang nghĩ thì dừng worker; resume hỏi lại với cùng moves và rng', async () => {
  await place(7, 7);
  const late = worker().onmessage!;
  await run(() => game.pause());
  await run(() => late({ data: { cell: 113, rng: 2 } }));
  expect(moves()).toEqual([112]);
  await run(() => game.resume());
  expect(FakeWorker.instances[0]!.terminated).toBe(true);
  expect(FakeWorker.instances[1]!.posted[0]).toEqual(FakeWorker.instances[0]!.posted[0]);
});
test('resume hai lần khi tới lượt máy chỉ gửi một câu hỏi', async () => {
  await open(saved([112]), false);
  await run(() => game.resume());
  await run(() => game.resume());
  expect(worker().posted).toHaveLength(1);
});
test('X đủ 5: onEnd won với value 0, không gọi onSave cho nước cuối, không hỏi máy', async () => {
  await open(saved(FOUR));
  await place(7, 7);
  expect(ctx.onEnd).toHaveBeenCalledExactlyOnceWith({ value: 0, outcome: 'won' });
  expect(ctx.onSave).not.toHaveBeenCalled();
  expect(FakeWorker.instances).toHaveLength(0);
});
test('O đủ 5: onEnd lost, 5 ô có class co-caro-win', async () => {
  await open(saved([0, at(7, 3), 2, at(7, 4), 4, at(7, 5), 6, at(7, 6), 8]));
  await reply({ cell: at(7, 7), rng: 2 });
  expect(ctx.onEnd).toHaveBeenCalledExactlyOnceWith({ value: 0, outcome: 'lost' });
  expect(ctx.onSave).not.toHaveBeenCalled();
  expect(el.querySelectorAll('.co-caro-win')).toHaveLength(5);
});
test('sau khi kết thúc thì bấm và Enter không làm gì', async () => {
  await open(saved(FOUR));
  await place(7, 7);
  await place(3, 3);
  await press(cell(3, 3), 'Enter');
  expect(moves()).toHaveLength(9);
  expect(aimed()).toEqual([]);
  expect(el.querySelector('.co-caro-status')!.textContent).toBe('');
});
test('khôi phục ván tới lượt máy: mount không hỏi, resume mới hỏi', async () => {
  await open(saved([112]), false);
  expect(FakeWorker.instances).toHaveLength(0);
  await run(() => game.resume());
  expect(worker().posted).toHaveLength(1);
});
test('khôi phục ván tới lượt người: bàn đúng và không hỏi máy', async () => {
  await open(saved([112, 113]));
  expect(cell(7, 7).classList).toContain('co-caro-x');
  expect(cell(7, 8).classList).toContain('co-caro-o');
  expect(cell(7, 8).tabIndex).toBe(0);
  expect(FakeWorker.instances).toHaveLength(0);
});
test('ván dở hỏng làm mount bị từ chối', async () => {
  await expect(gameModule.mount(el, { ...ctx, savedState: { moves: [1, 1], rng: 1 } })).rejects.toThrow();
});
test('worker trả ô đã có quân thì gọi onError, không vẽ bàn sai', async () => {
  await place(7, 7);
  await reply({ cell: 112, rng: 2 });
  expect(ctx.onError).toHaveBeenCalledTimes(1);
  expect(moves()).toEqual([112]);
});
test('worker lỗi thì gọi onError', async () => {
  await place(7, 7);
  await run(() => worker().onerror!('hỏng'));
  expect(ctx.onError).toHaveBeenCalledExactlyOnceWith('hỏng');
});
test('destroy dừng worker và làm rỗng el', async () => {
  await place(7, 7);
  const thinking = worker();
  await run(() => game.destroy());
  expect(thinking.terminated).toBe(true);
  expect(el.childElementCount).toBe(0);
});
test('225 ô có nhãn; ô vừa đi ghi vừa đi', async () => {
  await open(saved([112, 113]));
  expect(el.querySelectorAll('[role=gridcell][aria-label]')).toHaveLength(225);
  expect(cell(7, 7).getAttribute('aria-label')).toBe('Hàng 8, cột 8, quân X của bạn');
  expect(cell(7, 8).getAttribute('aria-label')).toBe('Hàng 8, cột 9, quân O của máy, vừa đi');
});
