export const SIZE = 15;
export const CELLS = SIZE * SIZE;

export interface CaroState { moves: number[]; rng: number }

const DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]] as const;

const isCell = (c: unknown): c is number => Number.isInteger(c) && (c as number) >= 0 && (c as number) < CELLS;

export function isMachineTurn(moves: readonly number[]): boolean {
  return moves.length % 2 === 1;
}

export function playMove(state: CaroState, cell: number): CaroState | null {
  if (!isCell(cell) || state.moves.includes(cell)) return null;
  return { moves: [...state.moves, cell], rng: state.rng };
}

/** Mọi ô của các hàng >= 5 đi qua nước cuối. */
export function winLine(moves: readonly number[]): number[] {
  const last = moves.at(-1);
  if (last === undefined) return [];
  const mine = new Set(moves.filter((_, i) => i % 2 === (moves.length - 1) % 2));
  const out = new Set<number>();
  for (const [dr, dc] of DIRS) {
    const line = [last];
    for (const sign of [1, -1]) {
      // Đi bằng hàng và cột để không nối qua mép bàn.
      let row = Math.floor(last / SIZE) + sign * dr;
      let col = (last % SIZE) + sign * dc;
      while (row >= 0 && row < SIZE && col >= 0 && col < SIZE && mine.has(row * SIZE + col)) {
        line.push(row * SIZE + col);
        row += sign * dr;
        col += sign * dc;
      }
    }
    if (line.length >= 5) for (const c of line) out.add(c);
  }
  return [...out].sort((a, b) => a - b);
}

/** Nhìn từ phía X. */
export function outcomeOf(moves: readonly number[]): 'won' | 'lost' | 'draw' | null {
  if (winLine(moves).length) return moves.length % 2 === 1 ? 'won' : 'lost';
  return moves.length === CELLS ? 'draw' : null;
}

export function parseState(raw: unknown): CaroState | null {
  const { moves, rng } = (raw ?? {}) as Partial<CaroState>;
  if (!Array.isArray(moves) || moves.length === 0 || !moves.every(isCell)) return null;
  if (new Set(moves).size !== moves.length) return null;
  if (!Number.isInteger(rng) || rng! < 0 || rng! > 0xffffffff) return null;
  // Xét mọi đoạn đầu để loại cả ván có người đã thắng ở giữa.
  for (let n = 1; n <= moves.length; n++) if (outcomeOf(moves.slice(0, n))) return null;
  return { moves: [...moves], rng: rng! };
}
