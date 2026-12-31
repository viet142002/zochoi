import { createRng, type Rng } from '../../core/rng';
import type { SwipeDirection } from '../../core/swipe';
import type { Params } from './difficulty';

export const COLS = 15, ROWS = 20, CELLS = COLS * ROWS, START_LEN = 3;
const START_ROW = 10, START_COL = 7;

export type Dir = SwipeDirection;
export type StepEvent = 'eat' | 'full' | 'over';

export interface GameState {
  phase: 'ready' | 'play' | 'over';
  snake: number[]; // đầu ở vị trí 0; ô đánh số row * COLS + col
  dir: Dir;
  food: number | null; // chỉ null khi lưới đã kín
  obstacles: number[];
  rng: number;
}

const DELTA: Record<Dir, readonly [number, number]> = { up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1] };
const BACK: Record<Dir, Dir> = { up: 'down', down: 'up', left: 'right', right: 'left' };

/** null: ra ngoài tường. */
export function neighbor(cell: number, dir: Dir, wrap: boolean): number | null {
  const row = Math.floor(cell / COLS) + DELTA[dir][0];
  const col = (cell % COLS) + DELTA[dir][1];
  if (!wrap && (row < 0 || row >= ROWS || col < 0 || col >= COLS)) return null;
  return ((row + ROWS) % ROWS) * COLS + ((col + COLS) % COLS);
}

function placeFood(snake: number[], obstacles: number[], rng: Rng): number | null {
  const taken = new Set([...snake, ...obstacles]);
  const free: number[] = [];
  for (let c = 0; c < CELLS; c++) if (!taken.has(c)) free.push(c);
  return free.length ? free[rng.int(free.length)]! : null;
}

export function createGame(p: Params, seed: number): GameState {
  const rng = createRng(seed);
  const snake = Array.from({ length: START_LEN }, (_, i) => START_ROW * COLS + START_COL - i);
  const obstacles: number[] = [];
  // Không sát tường, không ở hàng xuất phát, không kề nhau (kể cả chéo): vùng trống luôn liền và không có ngõ cụt.
  let open: number[] = [];
  for (let row = 1; row < ROWS - 1; row++) {
    if (row !== START_ROW) for (let col = 1; col < COLS - 1; col++) open.push(row * COLS + col);
  }
  for (let i = 0; i < p.obstacles; i++) {
    const rock = open[rng.int(open.length)]!;
    obstacles.push(rock);
    open = open.filter((c) => Math.abs(Math.floor(c / COLS) - Math.floor(rock / COLS)) > 1
      || Math.abs((c % COLS) - (rock % COLS)) > 1);
  }
  const food = placeFood(snake, obstacles, rng);
  return { phase: 'ready', snake, dir: 'right', food, obstacles, rng: rng.state() };
}

export function begin(s: GameState, dir: Dir): void {
  if (s.phase !== 'ready') return;
  if (dir === 'left') s.snake.reverse(); // đổi đầu với đuôi
  s.dir = dir;
  s.phase = 'play';
}

export function turn(queue: Dir[], current: Dir, dir: Dir): boolean {
  const last = queue.at(-1) ?? current;
  if (queue.length >= 2 || dir === last || dir === BACK[last]) return false;
  queue.push(dir);
  return true;
}

export function step(s: GameState, p: Params): StepEvent | null {
  if (s.phase !== 'play') return null;
  const next = neighbor(s.snake[0]!, s.dir, p.wrap);
  const eats = next !== null && next === s.food;
  // Không ăn thì đuôi rời ô của nó ngay trong bước này.
  if (next === null || s.obstacles.includes(next) || (eats ? s.snake : s.snake.slice(0, -1)).includes(next)) {
    s.phase = 'over';
    return 'over';
  }
  s.snake.unshift(next);
  if (!eats) {
    s.snake.pop();
    return null;
  }
  const rng = createRng(s.rng);
  s.food = placeFood(s.snake, s.obstacles, rng);
  s.rng = rng.state();
  if (s.food !== null) return 'eat';
  s.phase = 'over';
  return 'full';
}

export const intervalOf = (p: Params, score: number): number => Math.max(p.minMs, p.startMs - p.stepMs * score) / 1000;

export const scoreOf = (s: GameState): number => s.snake.length - START_LEN;

export function advance(s: GameState, queue: Dir[], p: Params, dt: number, carry: number) {
  const events: StepEvent[] = [];
  if (s.phase !== 'play') return { carry, events };
  carry += dt;
  for (;;) {
    const every = intervalOf(p, scoreOf(s));
    if (s.phase !== 'play' || carry + 1e-9 < every) break; // 1e-9 bù sai số cộng dồn
    carry -= every;
    s.dir = queue.shift() ?? s.dir;
    const event = step(s, p);
    if (event) events.push(event);
  }
  return { carry, events };
}

export function parseState(x: unknown, p: Params): GameState {
  const fail = () => new Error('ran-san-moi: ván lưu không hợp lệ');
  if (typeof x !== 'object' || x === null) throw fail();
  const { phase, snake, dir, food, obstacles, rng } = x as Record<string, unknown>;
  const cell = (c: unknown): c is number => Number.isInteger(c) && (c as number) >= 0 && (c as number) < CELLS;
  const cells = (a: unknown): a is number[] => Array.isArray(a) && a.every(cell) && new Set(a).size === a.length;
  if (phase !== 'play' || typeof dir !== 'string' || !Object.hasOwn(DELTA, dir)) throw fail();
  if (!cells(snake) || !cells(obstacles) || !cell(food)) throw fail();
  if (!Number.isInteger(rng) || (rng as number) < 0 || (rng as number) > 0xffffffff) throw fail();
  const linked = snake.every((c, i) => i === 0
    || (Object.keys(DELTA) as Dir[]).some((d) => neighbor(snake[i - 1]!, d, p.wrap) === c));
  if (snake.length < START_LEN || !linked || neighbor(snake[0]!, dir as Dir, p.wrap) === snake[1]) throw fail();
  if (snake.includes(food) || obstacles.includes(food) || obstacles.some((c) => snake.includes(c))) throw fail();
  return { phase, snake: [...snake], dir: dir as Dir, food, obstacles: [...obstacles], rng: rng as number };
}
