import type { Rng } from '../../core/rng';
import { DIFFICULTIES, type Difficulty } from '../../core/types';
import { grade, PEERS, solutions } from './solver';

export type UndoStep = [cell: number, value: number, notes: number]; // giá trị trước khi đổi
export interface SudokuState {
  puzzle: string;
  values: number[]; // 81 số, 0 là trống, gồm cả số đề cho
  notes: number[]; // 81 mặt nạ, bit (d - 1) là số d, từ 0 đến 511
  history: UndoStep[];
  elapsedMs: number;
  rng: number;
}
export type Move =
  | { type: 'digit' | 'note'; cell: number; digit: number }
  | { type: 'erase'; cell: number }
  | { type: 'undo' };

export function newState(puzzle: string, rng: number): SudokuState {
  return { puzzle, values: Array.from(puzzle, Number), notes: new Array<number>(81).fill(0), history: [], elapsedMs: 0, rng };
}

export const isGiven = (state: SudokuState, cell: number): boolean => state.puzzle[cell] !== '0';

/** Không đổi gì thì trả đúng `state` cũ. */
export function applyMove(state: SudokuState, move: Move): SudokuState {
  if (move.type === 'undo') {
    const step = state.history.at(-1);
    if (!step) return state;
    const [cell, value, notes] = step;
    return {
      ...state, values: state.values.with(cell, value), notes: state.notes.with(cell, notes),
      history: state.history.slice(0, -1),
    };
  }
  const { cell } = move;
  if (isGiven(state, cell)) return state;
  const value = state.values[cell]!;
  const notes = state.notes[cell]!;
  let next: [number, number];
  if (move.type === 'digit') next = [value === move.digit ? 0 : move.digit, 0];
  else if (move.type === 'note') {
    if (value) return state;
    next = [0, notes ^ (1 << (move.digit - 1))];
  } else next = [0, 0];
  if (next[0] === value && next[1] === notes) return state;
  return {
    ...state, values: state.values.with(cell, next[0]), notes: state.notes.with(cell, next[1]),
    history: [...state.history, [cell, value, notes]],
  };
}

export function conflicts(values: readonly number[]): Set<number> {
  return new Set(values.flatMap((v, c) => (v && PEERS[c]!.some((p) => values[p] === v) ? [c] : [])));
}

export const emptyCount = (values: readonly number[]): number => values.filter((v) => !v).length;

export const isSolved = (values: readonly number[]): boolean => !emptyCount(values) && !conflicts(values).size;

const isInt = (n: unknown, max: number): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= max;
const isList = (a: unknown, max: number): a is number[] => Array.isArray(a) && a.length === 81 && a.every((n) => isInt(n, max));

/** Ván dở có thể đến từ file nhập đã bị sửa: kiểm từng trường, sai thì ném. */
export function parseState(raw: unknown): SudokuState {
  const bad = () => new Error('sudoku: ván dở không hợp lệ');
  const { puzzle, values, notes, history, elapsedMs, rng } = (raw ?? {}) as Record<string, unknown>;
  if (
    typeof puzzle !== 'string' || !/^\d{81}$/.test(puzzle) ||
    !isList(values, 9) || !isList(notes, 511) || !Array.isArray(history) ||
    typeof elapsedMs !== 'number' || !Number.isFinite(elapsedMs) || elapsedMs < 0 || !isInt(rng, 0xffffffff)
  ) throw bad();
  const given = (c: number) => puzzle[c] !== '0';
  if (values.some((v, c) => given(c) && (v !== Number(puzzle[c]) || notes[c] !== 0))) throw bad();
  const steps = history.map((step: unknown): UndoStep => {
    if (!Array.isArray(step) || step.length !== 3) throw bad();
    const [cell, value, mask] = step as unknown[];
    if (!isInt(cell, 80) || given(cell) || !isInt(value, 9) || !isInt(mask, 511)) throw bad();
    return [cell, value, mask];
  });
  // Đề bị sửa cùng với số đề cho có thể vô nghiệm hoặc nhiều nghiệm.
  // grade() chạy trước: đề chế tạo có thể làm solutions() treo cả phút, còn đề của game luôn giải được bằng logic.
  if (grade(puzzle) === 5 || solutions(puzzle, 2).length !== 1 || isSolved(values)) throw bad();
  return { puzzle, values: [...values], notes: [...notes], history: steps, elapsedMs, rng };
}

export function playedOf(data: unknown, difficulty: Difficulty, total: number): number[] {
  const list = (data as Partial<Record<Difficulty, unknown>> | null | undefined)?.[difficulty];
  return Array.isArray(list) ? [...new Set(list.filter((i): i is number => isInt(i, total - 1)))] : [];
}

/** Đề chưa chơi; chơi hết thì đề nào cũng được, trừ đề vừa chơi. */
export function pickPuzzle(played: readonly number[], total: number, rng: Rng): number {
  const all = Array.from({ length: total }, (_, i) => i);
  let open = all.filter((i) => !played.includes(i));
  if (!open.length) open = all.filter((i) => i !== played.at(-1));
  return open[rng.int(open.length)]!;
}

export function markPlayed(data: unknown, difficulty: Difficulty, index: number, total: number): Record<Difficulty, number[]> {
  const next = Object.fromEntries(DIFFICULTIES.map((d) => [d, playedOf(data, d, d === difficulty ? total : Infinity)])) as
    Record<Difficulty, number[]>;
  const list = next[difficulty];
  // Đã đủ bộ thì bắt đầu vòng mới, kể cả khi đề này đã có trong danh sách cũ.
  if (list.length >= total) next[difficulty] = [index];
  else if (!list.includes(index)) list.push(index);
  return next;
}
