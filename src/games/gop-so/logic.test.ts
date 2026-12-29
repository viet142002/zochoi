import { expect, test } from 'vitest';
import { createRng } from '../../core/rng';
import { CONFIG } from './difficulty';
import type { SwipeDirection } from '../../core/swipe';
import { hasMoves, move, newGame, parseState, slide, spawn, STONE, undo, type GameState } from './logic';

const row = (cells: number[], dir: 'left' | 'right') =>
  slide([...cells, ...Array(12).fill(0)], 4, dir).cells.slice(0, 4);

test.each([
  [[2, 2, 2, 2], 'left', [4, 4, 0, 0]], [[4, 4, 8, 0], 'left', [8, 8, 0, 0]],
  [[2, 2, 2, 0], 'left', [4, 2, 0, 0]], [[2, 2, 2, 0], 'right', [0, 0, 2, 4]],
  [[2, 0, 0, 2], 'left', [4, 0, 0, 0]], [[2, 4, 8, 16], 'left', [2, 4, 8, 16]],
  [[2, STONE, 2, 0], 'left', [2, STONE, 2, 0]], [[2, 2, STONE, 2], 'right', [0, 4, STONE, 2]],
  [[0, 2, STONE, 0], 'right', [0, 2, STONE, 0]],
] as const)('%j %s', (cells, dir, out) => expect(row([...cells], dir)).toEqual(out));

test('đẩy lên, xuống theo cột và cộng điểm bằng giá trị ô mới', () => {
  const cells = [2, 0, 0, 0, 2, 0, 0, 0, 4, 0, 0, 0, 4, 0, 0, 0];
  expect(slide(cells, 4, 'up')).toMatchObject({ gained: 12, merged: [0, 4], moved: true });
  expect(slide(cells, 4, 'down').cells[12]).toBe(8);
});

test('không ô nào dịch chuyển thì moved là false', () =>
  expect(slide([2, 4, ...Array(14).fill(0)], 4, 'left').moved).toBe(false));

test('ván mới theo hạt giống 1', () => {
  expect(newGame(CONFIG.easy, createRng(1)).cells.map((v, i) => [i, v]).filter(([, v]) => v)).toEqual([[12, 4], [15, 2]]);
  expect(newGame(CONFIG.medium, createRng(1))).toEqual({
    cells: [0, 0, 0, 0, 0, 0, 0, 4, 0, 0, 2, 0, 0, 0, 0, 0],
    score: 0, rng: 3031295957, undosLeft: 3, reachedGoal: false, history: [],
  });
  expect(newGame(CONFIG.hard, createRng(1)).cells).toEqual([2, 0, 0, 0, 0, 0, 0, 0, 0, STONE, 0, 0, 0, 0, 0, 4]);
});

test('mức Khó luôn có đúng một ô đá, không ở góc, với 200 hạt giống', () => {
  for (let seed = 0; seed < 200; seed++) {
    const stones = newGame(CONFIG.hard, createRng(seed)).cells.flatMap((v, i) => (v === STONE ? [i] : []));
    expect(stones).toHaveLength(1);
    expect([0, 3, 12, 15]).not.toContain(stones[0]);
  }
});

test('khoảng 10% ô mới là số 4', () => {
  const rng = createRng(5);
  let fours = 0;
  for (let i = 0; i < 10_000; i++) if (spawn(Array(16).fill(0), rng).value === 4) fours++;
  expect(fours).toBeGreaterThan(900);
  expect(fours).toBeLessThan(1100);
});

test('hasMoves: bàn kín không có cặp nào thì hết nước; ô đá không tạo ra nước đi', () => {
  expect(hasMoves([2, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 4, 2, 4, 2], 4)).toBe(false);
  expect(hasMoves([2, 4, 2, 4, 4, STONE, 4, 2, 2, 4, 2, 4, 4, 2, 4, 2], 4)).toBe(false);
  expect(hasMoves([2, 2, 2, 4, 4, STONE, 4, 2, 2, 4, 2, 4, 4, 2, 4, 2], 4)).toBe(true);
  expect(hasMoves([0, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 4, 2, 4, 2], 4)).toBe(true);
});

const start = () => newGame(CONFIG.medium, createRng(1));
const go = (s: GameState, dir: SwipeDirection) => move(s, 4, dir)!.state;

test('nước đi sinh một ô mới theo trạng thái ngẫu nhiên', () => {
  const r = move(start(), 4, 'left')!;
  expect(r.spawned).toEqual({ index: 15, value: 2 });
  expect(r.state).toMatchObject({ cells: [0, 0, 0, 0, 4, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 2], score: 0, rng: 2399460287 });
  expect(r.state.history).toHaveLength(1);
});

test('nước không dịch chuyển trả null', () => {
  const s = { ...start(), cells: [2, 4, ...Array(14).fill(0)] };
  expect(move(s, 4, 'left')).toBeNull();
});

test('move không sửa trạng thái cũ', () => {
  const s = start();
  const copy = structuredClone(s);
  move(s, 4, 'left');
  expect(s).toEqual(copy);
});

test('hoàn tác trả bàn, điểm, ngẫu nhiên; đi lại nước cũ ra đúng ô cũ', () => {
  const s = start();
  const a = go(s, 'left');
  const back = undo(a)!;
  expect(back).toEqual({ ...s, undosLeft: 2 });
  expect(go(back, 'left').cells).toEqual(a.cells);
});

test('hoàn tác ba lần liên tiếp, lần thứ tư trả null', () => {
  let s = start();
  for (const d of ['left', 'up', 'right', 'down'] as const) s = go(s, d);
  const third = undo(undo(undo(s)!)!)!;
  expect(third.cells).toEqual(go(start(), 'left').cells);
  expect(third).toMatchObject({ undosLeft: 0, history: [] });
  expect(undo(third)).toBeNull();
});

test('hết lượt hoàn tác thì các nước sau không giữ bản chụp nào', () => {
  const s = go({ ...start(), undosLeft: 0 }, 'left');
  expect(s.history).toEqual([]);
});

test('hoàn tác khi chưa đi nước nào trả null', () => expect(undo(start())).toBeNull());

test('2048 chỉ báo một lần, kể cả sau khi hoàn tác rồi đạt lại', () => {
  const s = { ...start(), cells: [1024, 1024, ...Array(14).fill(0)], rng: 1 };
  const r = move(s, 4, 'left')!;
  expect(r).toMatchObject({ goalNow: true, gained: 2048, state: { reachedGoal: true, score: 2048 } });
  expect(move(undo(r.state)!, 4, 'left')!.goalNow).toBe(false);
});

test('trạng thái giữa ván đi qua JSON và parseState không đổi', () => {
  let s = start();
  for (const d of ['left', 'up', 'right', 'down'] as const) s = go(s, d);
  expect(parseState(JSON.parse(JSON.stringify(s)), CONFIG.medium)).toEqual(s);
});

test.each([
  ['null', null], ['sai cỡ bàn', { cells: Array(25).fill(0) }], ['ô là 3', { cells: [3, ...Array(15).fill(0)] }],
  ['ô là 1', { cells: [1, ...Array(15).fill(0)] }], ['ô là chuỗi', { cells: ['2', ...Array(15).fill(0)] }],
  ['có đá ở mức không có đá', { cells: [2, STONE, ...Array(14).fill(0)] }], ['điểm âm', { score: -4 }],
  ['rng ngoài 32 bit', { rng: 2 ** 32 }], ['undosLeft là 4', { undosLeft: 4 }], ['reachedGoal là số', { reachedGoal: 1 }],
  ['nhiều bản chụp hơn lượt còn lại', { undosLeft: 0, history: [{ cells: start().cells, score: 0, rng: 1 }] }],
  ['bản chụp hỏng', { history: [{ cells: [], score: 0, rng: 1 }] }],
  ['đã hết nước', { cells: [2, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 4, 2, 4, 2] }],
])('parseState từ chối: %s', (_, patch) =>
  expect(() => parseState(patch && { ...start(), ...patch }, CONFIG.medium)).toThrow());

test('parseState mức Khó từ chối đá ở góc và đá đổi chỗ giữa các bản chụp', () => {
  const s = newGame(CONFIG.hard, createRng(1)); // đá ở ô 9
  const cells = (stone: number) => Array.from({ length: 16 }, (_, i) => (i === stone ? STONE : i === 5 ? 2 : 0));
  expect(parseState({ ...s, history: [{ cells: cells(9), score: 0, rng: 1 }] }, CONFIG.hard)).toBeTruthy();
  expect(() => parseState({ ...s, cells: cells(0) }, CONFIG.hard)).toThrow();
  expect(() => parseState({ ...s, history: [{ cells: cells(6), score: 0, rng: 1 }] }, CONFIG.hard)).toThrow();
});
