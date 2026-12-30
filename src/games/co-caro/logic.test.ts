import { describe, expect, test } from 'vitest';
import { CELLS, migrateState, outcomeOf, parseState, playMove, rowCol, SIZE, viewport, winLine, type CaroState } from './logic';

const at = (row: number, col: number) => row * SIZE + col;
/** Xen kẽ X, O. Khi không truyền o, O đi các ô cách nhau ở hàng cuối nên không tạo được hàng 5. */
const FILL = [0, 2, 4, 6, 8, 10, 12, 14].map((c) => at(14, c));
const game = (x: number[], o: number[] = FILL) => x.flatMap((c, i) => (i < x.length - 1 ? [c, o[i]!] : [c]));

test.each([
  ['ngang', [at(7, 3), at(7, 4), at(7, 5), at(7, 6), at(7, 7)]],
  ['dọc', [at(3, 7), at(4, 7), at(5, 7), at(6, 7), at(7, 7)]],
  ['chéo xuống', [at(0, 0), at(1, 1), at(2, 2), at(3, 3), at(4, 4)]],
  ['chéo lên', [at(4, 10), at(3, 11), at(2, 12), at(1, 13), at(0, 14)]],
])('5 quân %s là thắng', (_, x) => {
  expect(outcomeOf(game(x))).toBe('won');
  expect(winLine(game(x))).toEqual([...x].sort((a, b) => a - b));
});
test('6 quân liên tiếp vẫn thắng và cả 6 ô nằm trong hàng thắng', () => {
  expect(winLine(game([0, 1, 2, 4, 5, 3].map((c) => at(7, c))))).toEqual([0, 1, 2, 3, 4, 5].map((c) => at(7, c)));
});
test('bị chặn hai đầu vẫn thắng', () => {
  expect(outcomeOf(game([3, 4, 5, 6, 7].map((c) => at(7, c)), [at(7, 2), at(7, 8), at(0, 0), at(0, 5)]))).toBe('won');
});
test('4 quân chưa thắng', () => expect(outcomeOf(game([3, 4, 5, 6].map((c) => at(7, c))))).toBeNull());
test('hàng không nối qua mép bàn', () => {
  expect(outcomeOf(game([at(3, 47), at(3, 48), at(3, 49), at(4, 0), at(4, 1)]))).toBeNull();
});
test('một nước tạo hai hàng thì trả đủ 9 ô', () => {
  const x = [at(7, 3), at(7, 4), at(7, 5), at(7, 6), at(3, 7), at(4, 7), at(5, 7), at(6, 7), at(7, 7)];
  expect(winLine(game(x))).toHaveLength(9);
});
test('O đủ 5 quân là thua', () => {
  const x = [at(0, 0), at(0, 2), at(0, 4), at(0, 6), at(0, 8)], o = [3, 4, 5, 6, 7].map((c) => at(7, c));
  expect(outcomeOf(x.flatMap((c, i) => [c, o[i]!]))).toBe('lost');
});
test('đầy bàn không ai đủ 5 là hòa, và chỉ hòa ở nước cuối', () => {
  const isX = (i: number) => ((i % SIZE) + 2 * Math.floor(i / SIZE)) % 4 < 2; // 1250 ô X, 1250 ô O, không có hàng 5
  const cells = Array.from({ length: CELLS }, (_, i) => i);
  const x = cells.filter(isX), o = cells.filter((i) => !isX(i));
  const moves = x.flatMap((c, i) => (i < o.length ? [c, o[i]!] : [c]));
  expect(moves).toHaveLength(2500);
  expect(outcomeOf(moves.slice(0, 2499))).toBeNull();
  expect(outcomeOf(moves)).toBe('draw');
});
test('playMove từ chối ô có quân và ô ngoài bàn, không sửa trạng thái cũ', () => {
  const s: CaroState = { moves: [112], rng: 1 };
  expect(playMove(s, 112)).toBeNull();
  expect(playMove(s, 2500)).toBeNull();
  expect(playMove(s, 113)).toEqual({ moves: [112, 113], rng: 1 });
  expect(s.moves).toEqual([112]);
});
test('parseState nhận ván hợp lệ sau khi đi qua JSON', () => {
  const s = { moves: [112, 113], rng: 4294967295 };
  expect(parseState(JSON.parse(JSON.stringify(s)))).toEqual(s);
});
describe('ván hỏng', () => {
  test.each([
    ['null', null], ['không có moves', { rng: 1 }], ['rỗng', { moves: [], rng: 1 }], ['ô trùng', { moves: [1, 1], rng: 1 }],
    ['ngoài bàn', { moves: [2500], rng: 1 }], ['số lẻ', { moves: [1.5], rng: 1 }], ['rng âm', { moves: [1], rng: -1 }],
    ['rng là chữ', { moves: [1], rng: 'a' }],
    ['đã kết thúc', { moves: game([3, 4, 5, 6, 7].map((c) => at(7, c))), rng: 1 }],
    ['đi tiếp sau khi đã thắng', { moves: [...game([3, 4, 5, 6, 7].map((c) => at(7, c))), at(0, 0)], rng: 1 }],
  ])('parseState từ chối ván hỏng: %s', (_, raw) => expect(parseState(raw)).toBeNull());
});

const mid = (r: number, c: number) => at(24 + r, 24 + c);
test('bàn thấy 15×15, quân tới sát mép thì mở thêm, tối đa 50', () => {
  expect(viewport([])).toEqual([17, 15]);
  expect(viewport([mid(5, -5)])).toEqual([17, 15]);
  expect(viewport([mid(0, 6)])).toEqual([16, 17]);
  expect(viewport([mid(-24, 0)])).toEqual([0, 50]);
  expect(viewport([mid(25, 25)])).toEqual([0, 50]);
  expect(rowCol(mid(0, 0), [])).toEqual([8, 8]);
  expect(rowCol(mid(0, 0), [mid(0, 6)])).toEqual([9, 9]);
});
test('ván dở bàn 15×15 được dời vào giữa bàn lớn', () => {
  expect(migrateState({ moves: [112, 0, 224], rng: 3 })).toEqual({ moves: [mid(0, 0), mid(-7, -7), mid(7, 7)], rng: 3 });
  expect(migrateState({ moves: [225], rng: 3 })).toBeNull();
  expect(migrateState(null)).toBeNull();
});
