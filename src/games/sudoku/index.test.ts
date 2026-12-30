import { act } from 'preact/test-utils';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { checkGameContract } from '../../core/testing/contract';
import { fakeContext } from '../../core/testing/fake-ctx';
import type { GameContext, GameInstance } from '../../core/types';
import { definition } from './definition';
import { gameModule } from './index';
import { newState, type SudokuState } from './logic';

const EASY = '075230690000807423000001507040003256206098010010000839002010908403000002680409005';
const EASY_SOLUTION = '875234691169857423324961587948173256236598714517642839752316948493785162681429375';
const nearlyWon = (): SudokuState => ({
  ...newState(EASY, 0), values: Array.from(EASY_SOLUTION, Number).with(0, 0), elapsedMs: 60000,
});

checkGameContract(definition);

const games: GameInstance[] = [];
beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  for (const g of games.splice(0)) g.destroy();
  document.body.replaceChildren();
  vi.useRealTimers();
});

async function mountGame(over: Partial<GameContext> = {}) {
  const el = document.body.appendChild(document.createElement('div'));
  const ctx = fakeContext({ difficulty: 'easy', ...over });
  const game = await gameModule.mount(el, ctx);
  games.push(game);
  const cell = (n: number) => el.querySelector<HTMLElement>(`[data-cell="${n}"]`)!;
  const key = (k: string, n = Number(el.querySelector('[data-autofocus]')!.getAttribute('data-cell'))) =>
    act(() => void cell(n).dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })));
  const text = () => Array.from({ length: 81 }, (_, i) => cell(i).textContent || '0').join('');
  const start = () => act(() => game.resume());
  return { el, ctx, game, cell, key, text, start };
}
const calls = (fn: unknown) => vi.mocked(fn as (...a: unknown[]) => unknown).mock.calls.map((c) => c[0]);

test('trước resume, phím số không có tác dụng và đồng hồ đứng yên', async () => {
  const { game, key, ctx, text } = await mountGame({ savedState: newState(EASY, 0) });
  key('1');
  vi.advanceTimersByTime(5000);
  expect(text()).toBe(EASY);
  expect(ctx.onSave).not.toHaveBeenCalled();
  expect((game.getState() as SudokuState).elapsedMs).toBe(0);
});
test('getState là null trước nước đầu, khác null sau nước đầu và cả khi đã hoàn tác hết', async () => {
  const { game, key, start, el } = await mountGame();
  start();
  expect(game.getState()).toBeNull();
  key('1');
  expect(game.getState()).not.toBeNull();
  act(() => void el.querySelector('[data-autofocus]')!
    .dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true })));
  expect((game.getState() as SudokuState).history).toEqual([]);
});
test('đề chỉ được ghi vào gameData ở nước đầu tiên, đúng một lần', async () => {
  const { ctx, key, start } = await mountGame();
  start();
  expect(ctx.gameData.set).not.toHaveBeenCalled();
  key('1');
  key('2');
  expect(ctx.gameData.set).toHaveBeenCalledTimes(1);
});
test('chơi tiếp ván dở không ghi gameData', async () => {
  const { ctx, key, start } = await mountGame({ savedState: newState(EASY, 0) });
  start();
  key('1');
  expect(ctx.gameData.set).not.toHaveBeenCalled();
});
test('nước đi có tác dụng gọi onSave và announce nhãn mới; nước không có tác dụng thì không gọi', async () => {
  const { ctx, key, start } = await mountGame({ savedState: newState(EASY, 0) });
  start();
  key('Backspace');
  key('5', 1);
  expect(ctx.onSave).not.toHaveBeenCalled();
  expect(ctx.announce).not.toHaveBeenCalled();
  key('1', 0);
  expect(ctx.onSave).toHaveBeenCalledTimes(1);
  expect(ctx.vibrate).toHaveBeenCalledWith(10);
  expect(ctx.announce).toHaveBeenLastCalledWith('Hàng 1, cột 1, số 1');
});
test('hoàn tác đọc ô vừa được trả lại, không phải ô đang chọn', async () => {
  const { ctx, key, start, cell } = await mountGame({ savedState: newState(EASY, 0) });
  start();
  key('1', 0);
  act(() => void cell(5).dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true })));
  expect(ctx.announce).toHaveBeenLastCalledWith('Hàng 1, cột 1, trống');
});
test('điền ô cuối mà còn số trùng: đọc cả lý do ván chưa kết thúc', async () => {
  const { ctx, key, start } = await mountGame({ savedState: nearlyWon() });
  start();
  key('7', 0);
  expect(ctx.announce).toHaveBeenLastCalledWith('Hàng 1, cột 1, số 7, bị trùng. Bàn đã đầy nhưng còn số trùng');
  expect(ctx.onEnd).not.toHaveBeenCalled();
});
test('mount và resume không gọi onScore; sau đó gọi tối đa 4 lần mỗi giây, tính tiếp từ thời gian đã lưu', async () => {
  const { ctx, start } = await mountGame({ savedState: { ...newState(EASY, 0), elapsedMs: 60000 } });
  start();
  expect(ctx.onScore).not.toHaveBeenCalled();
  vi.advanceTimersByTime(250);
  expect(calls(ctx.onScore)).toEqual([60250]);
  vi.advanceTimersByTime(750);
  expect(calls(ctx.onScore)).toHaveLength(4);
});
test('pause giữ nguyên elapsedMs và không còn timer nào', async () => {
  const { game, key, start, el } = await mountGame();
  start();
  key('1');
  vi.advanceTimersByTime(1000);
  act(() => game.pause());
  expect(vi.getTimerCount()).toBe(0);
  vi.advanceTimersByTime(5000);
  expect((game.getState() as SudokuState).elapsedMs).toBe(1000);
  expect(el.querySelector('.sudoku-hidden')).not.toBeNull();
});
test('điền số cuối: onEnd một lần với won và thời gian nguyên, không gọi onSave cho nước đó', async () => {
  const { ctx, key, start } = await mountGame({ savedState: nearlyWon() });
  start();
  key('8', 0);
  expect(calls(ctx.onEnd)).toEqual([{ value: 60000, outcome: 'won' }]);
  expect(ctx.onSave).not.toHaveBeenCalled();
});
test('sau khi thắng: resume không chạy lại đồng hồ, phím không đổi bàn, số vẫn hiện', async () => {
  const { ctx, game, key, start, text, el } = await mountGame({ savedState: nearlyWon() });
  start();
  key('8', 0);
  act(() => game.pause());
  start();
  expect(vi.getTimerCount()).toBe(0);
  key('Backspace', 0);
  expect(text()).toBe(EASY_SOLUTION);
  expect(el.querySelector('.sudoku-hidden')).toBeNull();
  expect(ctx.onEnd).toHaveBeenCalledTimes(1);
});
test('savedState hỏng làm mount bị từ chối', async () => {
  await expect(mountGame({ savedState: {} })).rejects.toThrow();
  expect(document.querySelector('.sudoku-root')).toBeNull();
});
test('cùng seed và gameData thì cùng đề; có đề đã chơi thì không chọn lại đề đó', async () => {
  const first = await mountGame();
  expect((await mountGame()).text()).toBe(first.text());
  first.start();
  first.key('1');
  const data = first.ctx.gameData.get();
  const next = await mountGame({ gameData: { get: () => data, set: () => {} } });
  next.start();
  next.key('Backspace');
  expect(next.text()).not.toBe((await mountGame()).text());
});
