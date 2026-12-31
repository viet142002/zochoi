import type { Rng } from '../../core/rng';
import { type Level, WALL_T } from './difficulty';

export const EAST = 1, SOUTH = 2;
/** Ô đánh số c = hàng * size + cột. `open[c]`: bit EAST, SOUTH bật khi có lối sang ô phải, ô dưới. */
export interface Maze { size: number; open: number[]; holes: number[] }
export interface Rect { x0: number; y0: number; x1: number; y1: number }

export function neighbors({ size, open }: Maze, c: number): number[] {
  const out: number[] = [];
  if (c % size < size - 1 && open[c]! & EAST) out.push(c + 1);
  if (c + size < size * size && open[c]! & SOUTH) out.push(c + size);
  if (c % size > 0 && open[c - 1]! & EAST) out.push(c - 1);
  if (c >= size && open[c - size]! & SOUTH) out.push(c - size);
  return out;
}

/** BFS từ ô 0 tới ô cuối, gồm hai đầu; không có đường thì []. */
export function findPath(m: Maze, avoidHoles: boolean): number[] {
  const goal = m.size * m.size - 1;
  const from = new Map<number, number>([[0, -1]]);
  for (const c of from.keys()) {
    for (const n of neighbors(m, c)) {
      if (!from.has(n) && !(avoidHoles && m.holes.includes(n))) from.set(n, c);
    }
  }
  const path: number[] = [];
  for (let c = goal; from.has(c); c = from.get(c)!) path.unshift(c);
  return path;
}

/** Đào lùi: cho một cây, nên từ xuất phát tới đích có đúng một đường. */
function carve(size: number, rng: Rng): number[] {
  const open = new Array<number>(size * size).fill(0);
  const seen = new Set([0]);
  const stack = [0];
  while (stack.length) {
    const c = stack.at(-1)!;
    const next = [
      c % size < size - 1 ? c + 1 : -1,
      c + size < size * size ? c + size : -1,
      c % size > 0 ? c - 1 : -1,
      c - size,
    ].filter((n) => n >= 0 && !seen.has(n));
    if (!next.length) {
      stack.pop();
      continue;
    }
    const n = next[rng.int(next.length)]!;
    const low = Math.min(c, n);
    open[low]! |= Math.abs(n - c) === 1 ? EAST : SOUTH;
    seen.add(n);
    stack.push(n);
  }
  return open;
}

const take = (from: number[], rng: Rng) => from.splice(rng.int(from.length), 1)[0]!;

export function generateMaze(level: Level, rng: Rng): Maze {
  const { size, holes, minPath, maxPath } = level;
  for (;;) {
    const maze: Maze = { size, open: carve(size, rng), holes: [] };
    const path = new Set(findPath(maze, false));
    if (path.size < minPath || path.size > maxPath) continue;
    // Hố chỉ nằm ngoài đường đi, và không sát ô xuất phát.
    const start = new Set(neighbors(maze, 0));
    const free = Array.from({ length: size * size }, (_, c) => c).filter((c) => !path.has(c) && !start.has(c));
    const near = free.filter((c) => neighbors(maze, c).some((n) => path.has(n)));
    const half = Math.ceil(holes / 2);
    if (free.length < holes || near.length < half) continue;
    while (maze.holes.length < half) maze.holes.push(take(near, rng));
    const rest = free.filter((c) => !maze.holes.includes(c));
    while (maze.holes.length < holes) maze.holes.push(take(rest, rng));
    return maze;
  }
}

/** Tường thành hình chữ nhật; các đoạn liền nhau trên cùng một đường được gộp. */
export function wallRects({ size, open }: Maze): Rect[] {
  const h = WALL_T / 2;
  const rects: Rect[] = [];
  for (const vertical of [false, true]) {
    for (let line = 0; line <= size; line++) {
      let start: number | null = null;
      for (let i = 0; i <= size; i++) {
        const before = vertical ? i * size + line - 1 : (line - 1) * size + i;
        const wall = i < size && (line === 0 || line === size || !(open[before]! & (vertical ? EAST : SOUTH)));
        if (wall) start ??= i;
        else if (start !== null) {
          const [a0, a1, b0, b1] = [start - h, i + h, line - h, line + h];
          rects.push(vertical ? { x0: b0, y0: a0, x1: b1, y1: a1 } : { x0: a0, y0: b0, x1: a1, y1: b1 });
          start = null;
        }
      }
    }
  }
  return rects;
}
