import type { Rng } from '../../core/rng';

export interface BoardSize { rows: number; cols: number; mineCount: number }
export interface Board extends BoardSize {
  phase: 'ready' | 'playing' | 'won' | 'lost';
  mines: readonly boolean[]; counts: readonly number[]; // toàn false và 0 khi ready
  open: readonly boolean[]; flags: readonly boolean[];
  exploded: number | null;
}
export type CellView = 'closed' | 'flag' | 'wrong-flag' | 'mine' | 'exploded' | number;
export interface SaveState {
  rows: number; cols: number; mines: number[]; open: number[]; flags: number[];
  active: number; elapsedMs: number; rng: number;
}

const MAX_CELLS = 1000; // file sao lưu bị sửa không được làm treo máy

export function createBoard({ rows, cols, mineCount }: BoardSize): Board {
  const n = rows * cols;
  return {
    rows, cols, mineCount, phase: 'ready', exploded: null,
    mines: Array<boolean>(n).fill(false), counts: Array<number>(n).fill(0),
    open: Array<boolean>(n).fill(false), flags: Array<boolean>(n).fill(false),
  };
}

/** Chỉ số tăng dần. */
export function neighbors({ rows, cols }: { rows: number; cols: number }, index: number): number[] {
  const row = Math.floor(index / cols);
  const col = index % cols;
  const out: number[] = [];
  for (let r = Math.max(0, row - 1); r <= Math.min(rows - 1, row + 1); r++)
    for (let c = Math.max(0, col - 1); c <= Math.min(cols - 1, col + 1); c++)
      if (r !== row || c !== col) out.push(r * cols + c);
  return out;
}

export function placeMines(size: BoardSize, first: number, rng: Rng): number[] {
  const safe = new Set([first, ...neighbors(size, first)]);
  const pool = Array.from({ length: size.rows * size.cols }, (_, i) => i).filter((i) => !safe.has(i));
  for (let k = 0; k < size.mineCount; k++) {
    const j = k + rng.int(pool.length - k);
    [pool[k], pool[j]] = [pool[j]!, pool[k]!];
  }
  return pool.slice(0, size.mineCount).sort((a, b) => a - b);
}

function withMines(board: Board, indices: readonly number[]): Board {
  const mines = board.mines.slice();
  const counts = board.counts.slice();
  for (const i of indices) {
    mines[i] = true;
    for (const n of neighbors(board, i)) counts[n]!++;
  }
  return { ...board, phase: 'playing', mines, counts };
}

const allOpened = (b: Board) => b.open.filter(Boolean).length === b.rows * b.cols - b.mineCount;
const over = (b: Board) => b.phase === 'won' || b.phase === 'lost';

/** Trả đúng board cũ khi không có gì đổi. */
export function openCell(board: Board, index: number, rng: Rng): Board {
  if (over(board) || board.open[index] || board.flags[index]) return board;
  const b = board.phase === 'ready' ? withMines(board, placeMines(board, index, rng)) : board;
  if (b.mines[index]) return { ...b, phase: 'lost', exploded: index };
  const open = b.open.slice();
  const stack = [index];
  open[index] = true;
  while (stack.length) {
    const i = stack.pop()!;
    if (b.counts[i] !== 0) continue;
    for (const n of neighbors(b, i)) {
      if (open[n] || b.flags[n]) continue;
      open[n] = true;
      stack.push(n);
    }
  }
  const next: Board = { ...b, open };
  return allOpened(next) ? { ...next, phase: 'won' } : next;
}

export function toggleFlag(board: Board, index: number): Board {
  if (over(board) || board.open[index]) return board;
  const flags = board.flags.slice();
  flags[index] = !flags[index];
  return { ...board, flags };
}

export function minesLeft(board: Board): number {
  return board.mineCount - board.flags.filter(Boolean).length;
}

export function cellView(board: Board, index: number): CellView {
  if (board.open[index]) return board.counts[index]!;
  const lost = board.phase === 'lost';
  if (index === board.exploded) return 'exploded';
  if (board.flags[index]) return lost && !board.mines[index] ? 'wrong-flag' : 'flag';
  return lost && board.mines[index] ? 'mine' : 'closed';
}

const indices = (cells: readonly boolean[]) => cells.flatMap((set, i) => (set ? [i] : []));

export function toSave(board: Board, extra: { active: number; elapsedMs: number; rng: number }): SaveState {
  return {
    rows: board.rows, cols: board.cols,
    mines: indices(board.mines), open: indices(board.open), flags: indices(board.flags),
    ...extra,
  };
}

const natural = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) >= 0;

export function fromSave(state: unknown): { board: Board; active: number; elapsedMs: number; rng: number } {
  const check: (ok: boolean) => asserts ok = (ok) => {
    if (!ok) throw new Error('do-min: ván dở hỏng');
  };
  check(typeof state === 'object' && state !== null);
  const { rows, cols, mines, open, flags, active, elapsedMs, rng } = state as Record<string, unknown>;
  check(natural(rows) && natural(cols) && rows > 0 && cols > 0 && rows * cols <= MAX_CELLS);
  const n = rows * cols;
  const list = (v: unknown): number[] => {
    check(Array.isArray(v) && v.every((i) => natural(i) && i < n) && new Set(v).size === v.length);
    return v as number[];
  };
  const mined = list(mines);
  check(mined.length > 0 && natural(active) && active < n && natural(elapsedMs) && natural(rng));
  const board = withMines(createBoard({ rows, cols, mineCount: mined.length }), mined);
  const opened = board.open.slice();
  const flagged = board.flags.slice();
  for (const i of list(open)) {
    check(!board.mines[i]);
    opened[i] = true;
  }
  for (const i of list(flags)) {
    check(!opened[i]);
    flagged[i] = true;
  }
  const next: Board = { ...board, open: opened, flags: flagged };
  check(!allOpened(next)); // không còn gì để mở thì ván không thể thắng
  return { board: next, active, elapsedMs, rng };
}
