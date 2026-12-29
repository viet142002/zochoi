import { expect, test } from 'vitest';
import { createRng } from '../../core/rng';
import { CONFIG } from './difficulty';
import { hasMoves, newGame, slide, spawn, STONE } from './logic';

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
