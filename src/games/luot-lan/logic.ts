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

export const STEP = 1 / 120; // giây
export const LANE_W = 2.4; // mét
export const JUMP_STEPS = 60, JUMP_H = 1.6, BUFFER_STEPS = 18;
export const OBSTACLE = { width: 2.0, depth: 0.8, lowHeight: 0.5, tallHeight: 2.2 } as const;
export type Action = 'left' | 'right' | 'jump';

export const VIEW_M = 110;
const BEHIND_M = 10;
const LANE_SPEED = LANE_W / 0.18; // m/giây
// Nửa tổng của khối (2,0 × 0,8) và người chạy (0,6 × 0,6).
const HIT_Z = 0.7;
const HIT_X = 1.3;
const CLEAR_Y = 0.4; // khối vàng vẽ cao 0,5 m
const MAX_DISTANCE = 1e7; // chặn ván hỏng làm fillRows lặp mãi
const MAX_ROWS = 10; // ván thật có nhiều nhất 7 hàng; cảnh vẽ tối đa 30 khối mỗi loại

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

export const laneX = (lane: number): number => (lane - 1) * LANE_W;

export function feetY(jump: number | null): number {
  if (jump === null) return 0;
  const t = jump / JUMP_STEPS;
  return 4 * JUMP_H * t * (1 - t);
}

/** null: bị bỏ qua hoặc chỉ được nhớ lại. */
export function act(s: RunState, a: Action): 'lane' | 'jump' | null {
  if (a === 'jump') {
    if (s.jump !== null) {
      s.buffer = BUFFER_STEPS;
      return null;
    }
    s.jump = 0;
    return 'jump';
  }
  const lane = s.lane + (a === 'left' ? -1 : 1);
  if (lane < 0 || lane > 2) return null;
  s.lane = lane as RunState['lane'];
  return 'lane';
}

/** Một bước STEP giây. 'jump': cú nhảy từ bộ nhớ lệnh vừa bật. Thứ tự các việc quyết định kết quả cố định. */
export function step(s: RunState, p: Params): 'jump' | 'crash' | null {
  s.distance += speedAt(s.distance, p) * STEP;
  const dx = laneX(s.lane) - s.x;
  const reach = LANE_SPEED * STEP;
  s.x = Math.abs(dx) <= reach ? laneX(s.lane) : s.x + Math.sign(dx) * reach;
  let event: 'jump' | null = null;
  if (s.buffer > 0) s.buffer--;
  if (s.jump !== null && ++s.jump >= JUMP_STEPS) {
    s.jump = null;
    if (s.buffer > 0) {
      s.jump = s.buffer = 0;
      event = 'jump';
    }
  }
  fillRows(s, p);
  const y = feetY(s.jump);
  const hit = s.rows.some((r) => Math.abs(r.z - s.distance) < HIT_Z && r.cells.some((c, i) =>
    Math.abs(s.x - laneX(i)) < HIT_X && (c === TALL || (c === LOW && y < CLEAR_Y))));
  return hit ? 'crash' : event;
}

export function parseRun(raw: unknown): RunState {
  const bad = (): never => {
    throw new Error('Ván Lướt Làn đã lưu bị hỏng');
  };
  const num = (v: unknown, min: number, max: number): number =>
    (typeof v === 'number' && v >= min && v <= max ? v : bad());
  const int = (v: unknown, max: number): number => (Number.isInteger(v) ? num(v, 0, max) : bad());
  const s = (raw ?? bad()) as Record<string, unknown>;
  const distance = num(s.distance, 0, MAX_DISTANCE);
  const list = s.rows;
  if (!Array.isArray(list) || list.length < 1 || list.length > MAX_ROWS) return bad();
  let previous = -1;
  const rows = list.map((r: { z?: unknown; cells?: unknown } | null): Row => {
    const z = (previous = num(r?.z, previous + 1, MAX_DISTANCE + 1000));
    const cells = r?.cells;
    if (!Array.isArray(cells) || cells.length !== 3) return bad();
    const [a, b, c] = cells.map((v) => int(v, TALL) as Cell) as Cells;
    if (a === TALL && b === TALL && c === TALL) bad();
    return { z, cells: [a, b, c] };
  });
  if (previous < distance) bad(); // hàng cuối luôn ở phía trước
  return {
    distance,
    lane: int(s.lane, 2) as RunState['lane'],
    x: num(s.x, -LANE_W, LANE_W),
    jump: s.jump === null ? null : int(s.jump, JUMP_STEPS - 1),
    buffer: int(s.buffer, BUFFER_STEPS),
    rows,
    rng: int(s.rng, 2 ** 32 - 1),
  };
}
