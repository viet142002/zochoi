import { describe, expect, test } from 'vitest';
import { createRng } from '../../core/rng';
import { PARAMS } from './difficulty';
import { chooseMove, type EngineParams } from './engine';
import { CELLS, outcomeOf, SIZE } from './logic';

/** Toạ độ trên khung 15×15 giữa bàn. */
const at = (row: number, col: number) => (row + 17) * SIZE + col + 17;
const old = (c: number) => at(Math.floor(c / 15), c % 15);
const easy = { ...PARAMS.easy, randomRate: 0 }; // bỏ phần ngẫu nhiên để kiểm phần tính
const LEVELS = [['dễ', easy], ['trung bình', PARAMS.medium], ['khó', PARAMS.hard]] as const;
/** Các nước máy có thể chọn với 20 hạt giống khác nhau. */
const picks = (moves: number[], p: EngineParams) => new Set(Array.from({ length: 20 }, (_, i) => chooseMove(moves, p, createRng(i))));
const THREE = [at(7, 6), at(2, 2), at(7, 7), at(12, 12), at(7, 8)];

test('thông số đúng spec', () => {
  expect(PARAMS.easy).toEqual({ depth: 1, fourPlies: 0, randomRate: 0.25, timeMs: 1500 });
  expect(PARAMS.medium).toEqual({ depth: 2, fourPlies: 0, randomRate: 0, timeMs: 1500 });
  expect(PARAMS.hard).toEqual({ depth: 4, fourPlies: 8, randomRate: 0, timeMs: 1500 });
});
describe.each(LEVELS)('mức %s', (_, p) => {
  test('có 4 quân thì thắng ngay, kể cả khi X cũng có 4', () => {
    const moves = [at(7, 4), at(3, 3), at(7, 5), at(3, 4), at(7, 6), at(3, 5), at(7, 7), at(3, 6), at(12, 12)];
    for (const m of picks(moves, p)) expect([at(3, 2), at(3, 7)]).toContain(m);
  });
  test('chặn 4 quân đã bị chặn một đầu', () => {
    expect(picks([at(7, 5), at(7, 4), at(7, 6), at(2, 2), at(7, 7), at(2, 12), at(7, 8)], p)).toEqual(new Set([at(7, 9)]));
  });
  test('chặn 4 quân có lỗ ở giữa', () => {
    expect(picks([at(7, 3), at(2, 2), at(7, 4), at(2, 12), at(7, 6), at(12, 2), at(7, 7)], p)).toEqual(new Set([at(7, 5)]));
  });
  test('chặn ba hở ở sát hai đầu', () => {
    for (const m of picks(THREE, p)) expect([at(7, 5), at(7, 9)]).toContain(m);
  });
  test('trả lời được nước đầu ở góc', () => {
    for (const m of picks([0], p)) expect(m > 0 && m < CELLS).toBe(true);
  });
});
test('mức dễ đi ngẫu nhiên khoảng 25%', () => {
  const moves = [at(7, 5), at(7, 4), at(7, 6), at(2, 2), at(7, 7), at(2, 12), at(7, 8)];
  const missed = Array.from({ length: 1000 }, (_, i) => chooseMove(moves, PARAMS.easy, createRng(i))).filter((m) => m !== at(7, 9)).length;
  expect(missed).toBeGreaterThan(200);
  expect(missed).toBeLessThan(300);
});
test('mức khó thắng bằng chuỗi nước bốn dài hơn 4 nước', () => {
  const moves = [112, 129, 81, 83, 96, 128, 66, 111, 80, 127, 64, 48, 51, 36, 126].map(old);
  const rng = createRng(5);
  // Đồng hồ đứng yên: máy CI chậm không được làm đổi nước đi.
  while (outcomeOf(moves) === null) moves.push(chooseMove(moves, PARAMS.hard, rng, () => 0)); // máy cầm cả hai bên
  expect(outcomeOf(moves)).toBe('lost'); // O thắng
  expect(moves.length).toBeLessThanOrEqual(24);
}, 20_000);
test('cùng trạng thái rng thì cùng nước đi', () => {
  expect(chooseMove(THREE, PARAMS.medium, createRng(9))).toBe(chooseMove(THREE, PARAMS.medium, createRng(9)));
});
test('hết giờ thì vẫn trả nước tốt nhất đã tìm được và dừng hỏi đồng hồ', () => {
  let calls = 0;
  const move = chooseMove(THREE, { ...PARAMS.hard, timeMs: 1 }, createRng(1), () => calls++);
  expect([at(7, 5), at(7, 9)]).toContain(move);
  expect(calls).toBe(2);
});
test('bàn còn hai ô trống thì chọn một trong hai', () => {
  const isX = (i: number) => ((i % SIZE) + 2 * Math.floor(i / SIZE)) % 4 < 2;
  const cells = Array.from({ length: CELLS }, (_, i) => i);
  const x = cells.filter(isX), o = cells.filter((i) => !isX(i));
  const full = x.flatMap((c, i) => (i < o.length ? [c, o[i]!] : [c]));
  for (const [, p] of LEVELS) expect(full.slice(CELLS - 2)).toContain(chooseMove(full.slice(0, CELLS - 2), p, createRng(1)));
});
test('không sửa mảng moves truyền vào', () => {
  const moves = [...THREE];
  chooseMove(moves, PARAMS.hard, createRng(1));
  expect(moves).toEqual(THREE);
});
