import { createRng, type Rng } from '../../core/rng';
import type { SwipeDirection } from '../../core/swipe';
import type { BoardConfig } from './difficulty';

export const STONE = -1;
export const MAX_UNDOS = 3;
export const GOAL = 2048;

export interface Snapshot { cells: number[]; score: number; rng: number }
export interface GameState extends Snapshot { undosLeft: number; reachedGoal: boolean; history: Snapshot[] }
export interface Slide { from: number; to: number }
export interface SlideResult { cells: number[]; gained: number; slides: Slide[]; merged: number[]; moved: boolean }

export function spawn(cells: number[], rng: Rng): { index: number; value: 2 | 4 } {
  const empty = cells.flatMap((v, i) => (v === 0 ? [i] : []));
  const index = empty[rng.int(empty.length)]!;
  const value = rng.next() < 0.9 ? 2 : 4;
  cells[index] = value;
  return { index, value };
}

export function newGame({ size, stones }: BoardConfig, rng: Rng): GameState {
  const cells: number[] = Array(size * size).fill(0);
  const corners = [0, size - 1, size * (size - 1), size * size - 1];
  for (let i = 0; i < stones; i++) {
    const free = cells.flatMap((v, at) => (v === 0 && !corners.includes(at) ? [at] : []));
    cells[free[rng.int(free.length)]!] = STONE;
  }
  spawn(cells, rng);
  spawn(cells, rng);
  return { cells, score: 0, rng: rng.state(), undosLeft: MAX_UNDOS, reachedGoal: false, history: [] };
}

export function slide(cells: readonly number[], size: number, dir: SwipeDirection): SlideResult {
  const vertical = dir === 'up' || dir === 'down';
  const reversed = dir === 'right' || dir === 'down';
  const out: number[] = cells.map((v) => (v === STONE ? STONE : 0));
  const slides: Slide[] = [];
  const merged: number[] = [];
  let gained = 0;

  for (let line = 0; line < size; line++) {
    // k = 0 là ô ở phía đang đẩy tới.
    const at = (k: number) => {
      const step = reversed ? size - 1 - k : k;
      return vertical ? step * size + line : line * size + step;
    };
    let next = 0; // chỗ đặt kế tiếp
    let open = -1; // ô còn được gộp
    for (let k = 0; k < size; k++) {
      const from = at(k);
      const value = cells[from]!;
      if (value === STONE) {
        next = k + 1;
        open = -1;
      } else if (value !== 0) {
        if (open >= 0 && out[open] === value) {
          out[open] = value * 2;
          gained += value * 2;
          merged.push(open);
          slides.push({ from, to: open });
          open = -1;
        } else {
          open = at(next++);
          out[open] = value;
          slides.push({ from, to: open });
        }
      }
    }
  }
  return { cells: out, gained, slides, merged, moved: slides.some((s) => s.from !== s.to) };
}

export function hasMoves(cells: readonly number[], size: number): boolean {
  return cells.some((v, i) => {
    if (v === 0) return true;
    if (v === STONE) return false;
    return (i % size < size - 1 && cells[i + 1] === v) || cells[i + size] === v;
  });
}

export interface MoveResult {
  state: GameState; gained: number; slides: Slide[]; merged: number[];
  spawned: { index: number; value: 2 | 4 };
  goalNow: boolean; // true đúng một lần mỗi ván
}

/** null: không ô nào dịch chuyển. */
export function move(state: GameState, size: number, dir: SwipeDirection): MoveResult | null {
  const { cells, gained, slides, merged, moved } = slide(state.cells, size, dir);
  if (!moved) return null;
  const rng = createRng(state.rng);
  const spawned = spawn(cells, rng);
  const goalNow = !state.reachedGoal && merged.some((i) => cells[i]! >= GOAL);
  const history = [...state.history, { cells: state.cells, score: state.score, rng: state.rng }];
  return {
    state: {
      cells, score: state.score + gained, rng: rng.state(),
      undosLeft: state.undosLeft, reachedGoal: state.reachedGoal || goalNow,
      history: history.slice(Math.max(0, history.length - state.undosLeft)), // slice(-0) giữ cả mảng
    },
    gained, slides, merged, spawned, goalNow,
  };
}

/** null: không có gì để lùi. */
export function undo(state: GameState): GameState | null {
  const last = state.history.at(-1);
  if (!last || state.undosLeft === 0) return null;
  const undosLeft = state.undosLeft - 1;
  const rest = state.history.slice(0, -1);
  return { ...last, undosLeft, reachedGoal: state.reachedGoal, history: rest.slice(Math.max(0, rest.length - undosLeft)) };
}

const isCount = (n: unknown, max = Number.MAX_SAFE_INTEGER): n is number =>
  Number.isInteger(n) && (n as number) >= 0 && (n as number) <= max;
const isTile = (v: unknown) =>
  v === 0 || v === STONE || (Number.isSafeInteger(v) && (v as number) >= 2 && Number.isInteger(Math.log2(v as number)));

function check(ok: unknown): asserts ok {
  if (!ok) throw new Error('gop-so: ván dở hỏng');
}

function parseSnapshot(raw: unknown, { size, stones }: BoardConfig): Snapshot {
  const { cells, score, rng } = (raw ?? {}) as Partial<Snapshot>;
  check(Array.isArray(cells) && cells.length === size * size && cells.every(isTile));
  const at = cells.flatMap((v, i) => (v === STONE ? [i] : []));
  const corners = [0, size - 1, size * (size - 1), size * size - 1];
  check(at.length === stones && !at.some((i) => corners.includes(i)));
  check(isCount(score) && isCount(rng, 2 ** 32 - 1));
  return { cells: [...cells], score, rng };
}

/** Ván dở có thể đến từ file nhập: kiểm toàn bộ, sai thì ném Error. */
export function parseState(raw: unknown, config: BoardConfig): GameState {
  const now = parseSnapshot(raw, config);
  const { undosLeft, reachedGoal, history } = raw as Partial<GameState>;
  check(isCount(undosLeft, MAX_UNDOS) && typeof reachedGoal === 'boolean');
  check(Array.isArray(history) && history.length <= undosLeft);
  const past = history.map((h) => parseSnapshot(h, config));
  check(past.every((p) => p.cells.every((v, i) => (v === STONE) === (now.cells[i] === STONE))));
  check(hasMoves(now.cells, config.size));
  return { ...now, undosLeft, reachedGoal, history: past };
}
