import { describe, expect, test } from 'vitest';
import { createRng } from '../../core/rng';
import { SIZES } from './difficulty';
import {
  cellView, createBoard, fromSave, minesLeft, neighbors, openCell, placeMines, toggleFlag, toSave, type Board,
} from './logic';

const rng = createRng(1);
const small = { rows: 3, cols: 4 };
const boardWith = (mines: number[], open: number[] = [], flags: number[] = []): Board =>
  fromSave({ ...small, mines, open, flags, active: 0, elapsedMs: 0, rng: 1 }).board;
const S = boardWith([1]);
const opened = (b: Board) => b.open.flatMap((o, i) => (o ? [i] : []));

test('thông số ba mức', () =>
  expect(SIZES).toEqual({
    easy: { cols: 8, rows: 10, mineCount: 10 },
    medium: { cols: 10, rows: 16, mineCount: 25 },
    hard: { cols: 12, rows: 22, mineCount: 50 },
  }));

test('ô kề ở góc, mép và giữa', () => {
  expect(neighbors(small, 0)).toEqual([1, 4, 5]);
  expect(neighbors(small, 7)).toEqual([2, 3, 6, 10, 11]);
  expect(neighbors(small, 5)).toEqual([0, 1, 2, 4, 6, 8, 9, 10]);
});

test('mìn cố định theo hạt giống', () =>
  expect(placeMines(SIZES.easy, 0, createRng(1))).toEqual([3, 28, 40, 45, 51, 52, 60, 77, 78, 79]));

test.each(['easy', 'medium', 'hard'] as const)('%s: 500 hạt giống, đủ mìn, không trùng, ô đầu và ô kề luôn an toàn', (d) => {
  const size = SIZES[d];
  const cells = size.rows * size.cols;
  for (let seed = 0; seed < 500; seed++) {
    const first = seed % cells;
    const b = openCell(createBoard(size), first, createRng(seed));
    const mines = b.mines.flatMap((m, i) => (m ? [i] : []));
    expect(mines.length).toBe(size.mineCount);
    expect([first, ...neighbors(size, first)].some((i) => b.mines[i])).toBe(false);
    expect(b.counts[first]).toBe(0);
    expect(b.phase).not.toBe('lost');
  }
});

test('lần mở đầu mở đúng vùng', () => {
  const b = openCell(createBoard(SIZES.easy), 0, createRng(1));
  expect(opened(b)).toEqual([0, 1, 2, 8, 9, 10, 11, 16, 17, 18, 19, 24, 25, 26, 27, 32, 33, 34, 35, 41, 42, 43]);
  expect(b.phase).toBe('playing');
});

test('mở lan rồi mở ô cuối thì thắng, không cần cờ', () => {
  const a = openCell(S, 8, rng);
  expect(opened(a)).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  expect(a.phase).toBe('playing');
  expect(openCell(a, 0, rng).phase).toBe('won');
});

test('mở lan không mở và không đi xuyên ô có cờ', () => {
  const b = openCell(toggleFlag(S, 7), 8, rng);
  expect(opened(b)).toEqual([4, 5, 6, 8, 9, 10, 11]);
  expect(b.flags[7]).toBe(true);
});

test('mở trúng mìn thì thua: hiện mìn, ô nổ, cờ sai; cờ đúng giữ nguyên', () => {
  const b = openCell(boardWith([1, 3], [], [3, 11]), 1, rng);
  expect(b).toMatchObject({ phase: 'lost', exploded: 1 });
  expect([1, 3, 11].map((i) => cellView(b, i))).toEqual(['exploded', 'flag', 'wrong-flag']);
});

test('mìn chưa cắm cờ hiện là mine khi thua, và là closed khi đang chơi hoặc đã thắng', () => {
  const b = boardWith([1, 3]);
  expect(cellView(b, 3)).toBe('closed');
  expect(cellView(openCell(b, 1, rng), 3)).toBe('mine');
  const won = openCell(openCell(S, 8, rng), 0, rng);
  expect(cellView(won, 1)).toBe('closed');
  expect(cellView(won, 0)).toBe(1);
});

describe('thao tác không đổi gì', () => {
  const flagged = toggleFlag(S, 0);
  const playing = openCell(S, 8, rng);
  const won = openCell(playing, 0, rng);
  const lost = openCell(S, 1, rng);
  test.each([
    ['mở ô có cờ', flagged, openCell(flagged, 0, rng)],
    ['mở ô đã mở', playing, openCell(playing, 8, rng)],
    ['cắm cờ ô đã mở', playing, toggleFlag(playing, 8)],
    ['mở sau khi thắng', won, openCell(won, 1, rng)],
    ['cắm cờ sau khi thắng', won, toggleFlag(won, 1)],
    ['mở sau khi thua', lost, openCell(lost, 0, rng)],
    ['cắm cờ sau khi thua', lost, toggleFlag(lost, 0)],
  ])('%s trả đúng object cũ', (_, before, next) => expect(next).toBe(before));
});

test('cắm cờ trước lần mở đầu được giữ lại sau khi đặt mìn', () => {
  const b = openCell(toggleFlag(createBoard(SIZES.easy), 79), 0, createRng(1));
  expect(b.flags[79]).toBe(true);
  expect(b.phase).toBe('playing');
});

test('số mìn còn lại có thể âm khi cắm thừa cờ', () => {
  const b = toggleFlag(toggleFlag(S, 0), 1);
  expect(minesLeft(b)).toBe(-1);
});

test('toSave rồi JSON rồi fromSave cho lại đúng bàn, ô đang chọn, thời gian và rng', () => {
  const b = toggleFlag(openCell(createBoard(SIZES.easy), 0, createRng(1)), 3);
  const saved = toSave(b, { active: 5, elapsedMs: 1234, rng: 99 });
  expect(fromSave(JSON.parse(JSON.stringify(saved)))).toEqual({ board: b, active: 5, elapsedMs: 1234, rng: 99 });
});

test('ván dở giữ kích thước riêng, không theo SIZES', () => {
  const r = fromSave(toSave(S, { active: 0, elapsedMs: 0, rng: 1 }));
  expect(r.board).toMatchObject({ rows: 3, cols: 4, mineCount: 1 });
});

const bad = (patch: object) =>
  ({ rows: 3, cols: 4, mines: [1], open: [8], flags: [], active: 8, elapsedMs: 0, rng: 1, ...patch });

test('trạng thái mẫu của bad() là hợp lệ', () => expect(() => fromSave(bad({}))).not.toThrow());

test.each([
  ['null', null], ['không phải object', 'x'], ['rows bằng 0', bad({ rows: 0 })], ['cols là số lẻ', bad({ cols: 4.5 })],
  ['bàn quá lớn', bad({ rows: 1000, cols: 1000 })], ['không có mìn', bad({ mines: [] })], ['mìn ngoài bàn', bad({ mines: [12] })],
  ['mìn trùng', bad({ mines: [1, 1] })], ['mìn đã mở', bad({ open: [1] })], ['ô vừa mở vừa có cờ', bad({ open: [8], flags: [8] })],
  ['đã mở hết ô an toàn', bad({ open: [0, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] })],
  ['ô đang chọn ngoài bàn', bad({ active: 12 })], ['thời gian âm', bad({ elapsedMs: -1 })], ['thiếu rng', bad({ rng: undefined })],
])('fromSave từ chối %s', (_, s) => expect(() => fromSave(s)).toThrow());
