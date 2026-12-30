import { expect, test } from 'vitest';
import { createRng } from '../../core/rng';
import {
  applyMove, conflicts, emptyCount, isSolved, markPlayed, newState, parseState, pickPuzzle, playedOf, type Move,
} from './logic';

const EASY = '075230690000807423000001507040003256206098010010000839002010908403000002680409005';
const EASY_SOLUTION = '875234691169857423324961587948173256236598714517642839752316948493785162681429375';
const s0 = newState(EASY, 0);
const digit = (cell: number, d: number): Move => ({ type: 'digit', cell, digit: d });
const note = (cell: number, d: number): Move => ({ type: 'note', cell, digit: d });

test('điền, đè số khác, nhập lại cùng số thì xóa', () => {
  const a = applyMove(s0, digit(0, 5));
  expect(a.values[0]).toBe(5);
  const b = applyMove(a, digit(0, 8));
  expect(b.values[0]).toBe(8);
  expect(applyMove(b, digit(0, 8)).values[0]).toBe(0);
});
test('không đổi trạng thái cũ', () => {
  applyMove(s0, digit(0, 5));
  expect(s0.values[0]).toBe(0);
  expect(s0.history).toEqual([]);
});
test.each<[string, Move]>([
  ['điền ô đề cho', digit(1, 5)], ['ghi nháp ô đề cho', note(1, 5)], ['xóa ô đề cho', { type: 'erase', cell: 1 }],
  ['xóa ô trống', { type: 'erase', cell: 0 }], ['hoàn tác khi chưa có bước nào', { type: 'undo' }],
])('%s không có tác dụng', (_, m) => expect(applyMove(s0, m)).toBe(s0));
test('nháp bật tắt từng số; ô đã có số thì không ghi nháp', () => {
  const a = applyMove(applyMove(s0, note(0, 1)), note(0, 9));
  expect(a.notes[0]).toBe(0b100000001);
  expect(applyMove(a, note(0, 1)).notes[0]).toBe(0b100000000);
  const b = applyMove(s0, digit(0, 5));
  expect(applyMove(b, note(0, 1))).toBe(b);
});
test('điền số xóa nháp, hoàn tác trả lại nháp', () => {
  const a = applyMove(s0, note(0, 4));
  const b = applyMove(a, digit(0, 8));
  expect(b.notes[0]).toBe(0);
  const c = applyMove(b, { type: 'undo' });
  expect([c.values[0], c.notes[0]]).toEqual([0, 0b1000]);
});
test('xóa ô bỏ cả số lẫn nháp', () => {
  for (const m of [digit(0, 5), note(0, 5)]) {
    const a = applyMove(applyMove(s0, m), { type: 'erase', cell: 0 });
    expect([a.values[0], a.notes[0]]).toEqual([0, 0]);
  }
});
test('300 bước rồi hoàn tác 300 lần thì về đúng bàn đầu', () => {
  let s = s0;
  for (let i = 0; i < 300; i++) s = applyMove(s, digit(0, (i % 9) + 1));
  for (let i = 0; i < 300; i++) s = applyMove(s, { type: 'undo' });
  expect(s).toEqual(s0);
});

test('trùng trong hàng tô cả ô đề cho', () => {
  const c = conflicts(applyMove(s0, digit(0, 2)).values);
  expect(c.has(0)).toBe(true);
  expect(c.has(3)).toBe(true);
});
test('số sai nhưng chưa trùng thì không tô', () => expect(conflicts(applyMove(s0, digit(0, 1)).values).size).toBe(0));
test('chỉ thắng khi đầy và không trùng', () => {
  const full = Array.from(EASY_SOLUTION, Number);
  expect(isSolved(full)).toBe(true);
  expect(emptyCount(full)).toBe(0);
  expect(isSolved(full.with(0, 1))).toBe(false);
  expect(isSolved(full.with(0, 0))).toBe(false);
  expect(emptyCount(s0.values)).toBe(41);
});

test('parseState nhận lại đúng trạng thái đã qua JSON', () => {
  const s = applyMove(applyMove(s0, note(0, 4)), digit(0, 8));
  expect(parseState(JSON.parse(JSON.stringify(s)))).toEqual(s);
});
test.each([
  ['null', null], ['thiếu trường', {}], ['đề sai độ dài', { ...s0, puzzle: '123' }],
  ['số đề cho bị đổi', { ...s0, values: s0.values.with(1, 9) }], ['giá trị 10', { ...s0, values: s0.values.with(0, 10) }],
  ['nháp 512', { ...s0, notes: s0.notes.with(0, 512) }], ['lịch sử trỏ ra ngoài bàn', { ...s0, history: [[81, 0, 0]] }],
  ['lịch sử trỏ vào ô đề cho', { ...s0, history: [[1, 0, 0]] }], ['thời gian âm', { ...s0, elapsedMs: -1 }],
  ['ván đã giải xong', { ...s0, values: Array.from(EASY_SOLUTION, Number) }],
  // Đề và số cùng bị sửa cho khớp nhau (hai số 5 ở hàng đầu): không thể thắng.
  ['đề không còn lời giải', { ...s0, puzzle: '5' + EASY.slice(1), values: s0.values.with(0, 5) }],
  // Một lời giải nhưng bộ giải logic không giải hết: đề như vậy không có trong bộ, và dò nghiệm có thể rất lâu.
  ['đề phải đoán', newState('800000000003600000070090200050007000000045700000100030001000068008500010090000400', 0)],
])('parseState từ chối %s', (_, raw) => expect(() => parseState(raw)).toThrow());

test('chọn đề chưa chơi', () => expect(pickPuzzle([0, 1, 3], 4, createRng(1))).toBe(2));
test('chơi hết thì chọn lại nhưng tránh đề vừa chơi', () => {
  for (let seed = 0; seed < 50; seed++) expect(pickPuzzle([2, 0, 1], 3, createRng(seed))).not.toBe(1);
});
test('markPlayed nối vào cuối, không ghi trùng, đầy thì bắt đầu danh sách mới', () => {
  expect(markPlayed(undefined, 'easy', 5, 200)).toEqual({ easy: [5], medium: [], hard: [] });
  expect(markPlayed({ easy: [5], hard: [1] }, 'easy', 5, 200)).toEqual({ easy: [5], medium: [], hard: [1] });
  expect(markPlayed({ easy: [0, 1, 2] }, 'easy', 0, 3).easy).toEqual([0]);
});
test.each([[undefined], [null], ['x'], [{ easy: 'x' }], [{ easy: [-1, 1.5, 200, '3'] }]])('playedOf bỏ dữ liệu hỏng %j', (d) =>
  expect(playedOf(d, 'easy', 200)).toEqual([]));
