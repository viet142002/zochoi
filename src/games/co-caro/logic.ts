export const SIZE = 50;
export const CELLS = SIZE * SIZE;
/** Cỡ bàn thấy lúc đầu; quân tới sát mép thì bàn hiện thêm, tối đa SIZE. */
export const VIEW = 15;

const MID = SIZE / 2 - 1; // ô giữa; bàn chẵn nên phía dưới và phải dư một hàng

/** Phần bàn đang thấy: [hàng cột đầu, số ô mỗi cạnh]. */
export function viewport(moves: readonly number[]): [number, number] {
  const far = Math.max(0, ...moves.map((c) => Math.max(Math.abs(Math.floor(c / SIZE) - MID), Math.abs((c % SIZE) - MID))));
  const half = Math.max((VIEW - 1) / 2, far + 2);
  const off = Math.max(0, MID - half);
  return [off, Math.min(SIZE - 1, MID + half) - off + 1];
}

/** Hàng, cột (từ 1) tính trên phần bàn đang thấy. */
export function rowCol(cell: number, moves: readonly number[]): [number, number] {
  const [off] = viewport(moves);
  return [Math.floor(cell / SIZE) - off + 1, (cell % SIZE) - off + 1];
}

/** Ván dở saveVersion 1 đánh số ô theo bàn 15×15: dời vào giữa bàn lớn. */
export function migrateState(raw: unknown): unknown | null {
  const { moves, rng } = (raw ?? {}) as Partial<CaroState>;
  const old = (c: unknown) => Number.isInteger(c) && (c as number) >= 0 && (c as number) < 225;
  if (!Array.isArray(moves) || !moves.every(old)) return null;
  const off = MID - 7;
  return { moves: moves.map((c) => (Math.floor(c / 15) + off) * SIZE + (c % 15) + off), rng };
}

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
