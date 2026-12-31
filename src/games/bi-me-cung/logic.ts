import type { Rng } from '../../core/rng';
import type { Difficulty } from '../../core/types';
import { ACCEL, BALL_R, BOUNCE, DRAG, FALL_S, GOAL_R, HIT_SPEED, HOLE_R, LEVELS, STEP } from './difficulty';
import { generateMaze, type Maze, type Rect, wallRects } from './maze';

/** x sang phải, y xuống dưới. */
export interface Vec { x: number; y: number }
export interface Ball { x: number; y: number; vx: number; vy: number }
/** `falling`: số giây chìm còn lại, 0 là đang lăn. `acc`: thời gian chưa đủ một bước. */
export interface Game { maze: Maze; walls: Rect[]; ball: Ball; falling: number; won: boolean; acc: number }
export type GameEvent = { type: 'hit'; speed: number } | { type: 'fell' } | { type: 'respawn' } | { type: 'won' };
export interface SavedState { maze: Maze; ball: Ball; falling: number; elapsedMs: number; rng: number }

const EPS = 1e-9; // sai số cộng dồn
const startBall = (): Ball => ({ x: 0.5, y: 0.5, vx: 0, vy: 0 });
const create = (maze: Maze, ball: Ball, falling: number): Game => (
  { maze, walls: wallRects(maze), ball, falling, won: false, acc: 0 }
);

export function newGame(difficulty: Difficulty, rng: Rng): Game {
  return create(generateMaze(LEVELS[difficulty], rng), startBall(), 0);
}

function collide(b: Ball, walls: Rect[], events: GameEvent[]): void {
  for (let pass = 0; pass < 2; pass++) { // lượt hai giải đúng góc trong
    for (const r of walls) {
      const qx = Math.min(Math.max(b.x, r.x0), r.x1);
      const qy = Math.min(Math.max(b.y, r.y0), r.y1);
      const d = Math.hypot(b.x - qx, b.y - qy);
      if (d >= BALL_R || d === 0) continue;
      const nx = (b.x - qx) / d;
      const ny = (b.y - qy) / d;
      b.x = qx + nx * BALL_R;
      b.y = qy + ny * BALL_R;
      const vn = b.vx * nx + b.vy * ny;
      if (vn >= 0) continue;
      b.vx -= (1 + BOUNCE) * vn * nx;
      b.vy -= (1 + BOUNCE) * vn * ny;
      if (-vn > HIT_SPEED) events.push({ type: 'hit', speed: -vn });
    }
  }
}

function tick(g: Game, input: Vec, events: GameEvent[]): void {
  const b = g.ball;
  if (g.falling > 0) {
    g.falling -= STEP;
    if (g.falling > EPS) return;
    g.falling = 0;
    Object.assign(b, startBall());
    events.push({ type: 'respawn' });
    return;
  }
  const k = Math.exp(-DRAG * STEP);
  b.vx = (b.vx + input.x * ACCEL * STEP) * k;
  b.vy = (b.vy + input.y * ACCEL * STEP) * k;
  b.x += b.vx * STEP;
  b.y += b.vy * STEP;
  collide(b, g.walls, events);

  const { size, holes } = g.maze;
  const from = (c: number) => Math.hypot(b.x - ((c % size) + 0.5), b.y - (Math.floor(c / size) + 0.5));
  if (holes.some((c) => from(c) < HOLE_R)) {
    g.falling = FALL_S;
    b.vx = b.vy = 0;
    events.push({ type: 'fell' });
  } else if (from(size * size - 1) < GOAL_R) {
    g.won = true;
    events.push({ type: 'won' });
  }
}

/** Sửa `g` tại chỗ theo bước cố định, nên mọi tần số khung cho cùng kết quả. */
export function advance(g: Game, input: Vec, dt: number): GameEvent[] {
  const events: GameEvent[] = [];
  if (g.won) return events;
  g.acc += dt;
  while (g.acc >= STEP - EPS && !g.won) {
    g.acc -= STEP;
    tick(g, input, events);
  }
  return events;
}

export function serialize({ maze, ball: b, falling }: Game, elapsedMs: number, rng: number): SavedState {
  return {
    maze: { size: maze.size, open: [...maze.open], holes: [...maze.holes] },
    ball: { x: b.x + 0, y: b.y + 0, vx: b.vx + 0, vy: b.vy + 0 }, // JSON đổi -0 thành 0
    falling,
    elapsedMs,
    rng,
  };
}

export function restore(saved: unknown): { game: Game; elapsedMs: number; rng: number } {
  const bad = (): never => {
    throw new Error('Ván Bi Mê Cung bị hỏng');
  };
  const num = (v: unknown, min: number, max: number): number =>
    (typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : bad());
  const int = (v: unknown, min: number, max: number): number => (Number.isInteger(v) ? num(v, min, max) : bad());
  const list = (v: unknown, max: number): number[] =>
    (Array.isArray(v) ? v.map((n) => int(n, 0, max)) : bad());

  const s = (saved ?? bad()) as Partial<SavedState>;
  const size = int(s.maze?.size, 2, 25);
  const open = list(s.maze?.open, 3);
  if (open.length !== size * size) bad();
  const holes = list(s.maze?.holes, size * size - 1);
  const ball: Ball = {
    x: num(s.ball?.x, 0, size),
    y: num(s.ball?.y, 0, size),
    vx: num(s.ball?.vx, -Infinity, Infinity),
    vy: num(s.ball?.vy, -Infinity, Infinity),
  };
  return {
    game: create({ size, open, holes }, ball, num(s.falling, 0, FALL_S)),
    elapsedMs: num(s.elapsedMs, 0, Infinity),
    rng: int(s.rng, 0, Infinity),
  };
}
