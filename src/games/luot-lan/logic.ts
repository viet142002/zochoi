import { createRng } from '../../core/rng';
import { type Params, RAMP_M } from './difficulty';

export const FREE = 0, LOW = 1, TALL = 2;
export type Cell = 0 | 1 | 2;
export type Cells = [Cell, Cell, Cell]; // trái, giữa, phải
export interface Row { z: number; cells: Cells } // z: mét tính từ vạch xuất phát

export interface RunState {
  distance: number;
  lane: 0 | 1 | 2; // làn đích
  x: number; // vị trí ngang thật, mét, 0 là làn giữa
  jump: number | null; // số bước đã bay, null khi ở dưới đất
  buffer: number; // số bước còn nhớ lệnh nhảy
  rows: Row[]; // luôn có ít nhất một hàng, z tăng dần
  rng: number;
}

export const VIEW_M = 110;
const BEHIND_M = 10;

const CELLS: Cell[] = [FREE, LOW, TALL];
export const PATTERNS: readonly Cells[] = CELLS
  .flatMap((a) => CELLS.flatMap((b) => CELLS.map((c): Cells => [a, b, c])))
  .filter((p) => p.some((c) => c !== FREE) && p.some((c) => c !== TALL));

/** Từ mọi làn đứng được ở `prev`, một lần vuốt là đủ để qua `next`. */
export const isFair = (prev: Cells, next: Cells): boolean => [0, 1, 2].every((l) =>
  prev[l] === TALL || next[l] !== TALL || next[l - 1] === FREE || next[l + 1] === FREE);

export const speedAt = (distance: number, p: Params): number =>
  p.startSpeed + (p.endSpeed - p.startSpeed) * Math.min(1, distance / RAMP_M);

export function newRun(seed: number, p: Params): RunState {
  const s: RunState = { distance: 0, lane: 1, x: 0, jump: null, buffer: 0, rows: [], rng: seed >>> 0 };
  fillRows(s, p);
  return s;
}

export function fillRows(s: RunState, p: Params): void {
  // Luôn giữ hàng cuối: nó quyết định hàng kế tiếp.
  while (s.rows.length > 1 && s.rows[0]!.z < s.distance - BEHIND_M) s.rows.shift();
  let last = s.rows.at(-1);
  if (last && last.z >= s.distance + VIEW_M) return;
  const rng = createRng(s.rng);
  do {
    const prev: Cells = last?.cells ?? [FREE, FREE, FREE];
    const choices = PATTERNS.filter((c) => isFair(prev, c));
    last = { z: last ? last.z + p.spacing : 2 * p.spacing, cells: [...choices[rng.int(choices.length)]!] };
    s.rows.push(last);
  } while (last.z < s.distance + VIEW_M);
  s.rng = rng.state();
}
