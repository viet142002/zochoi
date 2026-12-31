import { createRng, type Rng } from '../../core/rng';
import type { Params } from './difficulty';

export const W = 360, H = 480, COLS = 8, ROWS = 6, BALL_R = 6;
export const BRICK_W = 41, BRICK_H = 16, PADDLE_Y = 440, PADDLE_H = 12;

export interface GameState {
  board: number;
  bricks: number[]; // 48 số 0 hoặc 1, theo hàng
  score: number;
  lives: number;
  paddleX: number; // tâm thanh đỡ
  phase: 'serve' | 'play' | 'over';
  ball: { x: number; y: number; vx: number; vy: number };
  rng: number;
}

export function brickRect(i: number): { x: number; y: number } {
  return { x: 2 + (i % COLS) * 45, y: 48 + Math.floor(i / COLS) * 20 };
}

export function speedFor(p: Params, board: number): number {
  return Math.min(p.speed * 1.05 ** (board - 1), p.speed * 1.5);
}

export function makeBricks(board: number, rng: Rng): number[] {
  const rows = Math.min(3 + board, ROWS), kind = rng.int(5), p = rng.int(2);
  return Array.from({ length: COLS * ROWS }, (_, i) => {
    const r = Math.floor(i / COLS), c = i % COLS;
    if (r >= rows) return 0;
    const inset = Math.min(p ? rows - 1 - r : r, 3);
    const on = kind === 0 ? true                                   // kín
      : kind === 1 ? (r + c + p) % 2 === 0                         // bàn cờ
      : kind === 2 ? Math.floor((c + p) / 2) % 2 === 0             // cột
      : kind === 3 ? c >= inset && c < COLS - inset                // kim tự tháp
      : (c + (p ? r : rows - r)) % 4 < 3;                          // sọc chéo
    return on ? 1 : 0;
  });
}

export function createGame(p: Params, seed: number): GameState {
  const rng = createRng(seed);
  const bricks = makeBricks(1, rng);
  return {
    board: 1, bricks, score: 0, lives: p.lives, paddleX: W / 2, phase: 'serve',
    ball: { x: W / 2, y: PADDLE_Y - BALL_R, vx: 0, vy: 0 }, rng: rng.state(),
  };
}

export function isFresh(s: GameState, p: Params): boolean {
  return s.phase === 'serve' && s.board === 1 && s.score === 0 && s.lives === p.lives;
}

/** Ván dở có thể đến từ file nhập: kiểm trước khi dùng, sai thì ném. */
export function parseState(x: unknown, p: Params): GameState {
  const s = x as GameState | null;
  const int = (v: unknown, min: number, max = Infinity) => Number.isInteger(v) && (v as number) >= min && (v as number) <= max;
  const num = (v: unknown, min = -Infinity, max = Infinity) => Number.isFinite(v) && (v as number) >= min && (v as number) <= max;
  const ok = !!s && int(s.board, 1) && int(s.score, 0) && int(s.lives, 1, p.lives) && int(s.rng, 0, 2 ** 32 - 1)
    && (s.phase === 'serve' || s.phase === 'play') && num(s.paddleX, 0, W)
    && Array.isArray(s.bricks) && s.bricks.length === COLS * ROWS
    && s.bricks.every((v) => v === 0 || v === 1) && s.bricks.includes(1)
    && !!s.ball && num(s.ball.x, 0, W) && num(s.ball.y, 0, H + BALL_R) && num(s.ball.vx) && num(s.ball.vy);
  if (!ok) throw new Error('pha-gach: ván lưu không hợp lệ');
  const { x: bx, y, vx, vy } = s.ball;
  const speed = speedFor(p, s.board);
  if (s.phase === 'play' && (Math.abs(vy) < 0.49 * speed || Math.hypot(vx, vy) > 1.01 * speed))
    throw new Error('pha-gach: vận tốc bóng không hợp lệ');
  const state: GameState = {
    board: s.board, bricks: [...s.bricks], score: s.score, lives: s.lives, paddleX: s.paddleX,
    phase: s.phase, ball: { x: bx, y, vx, vy }, rng: s.rng,
  };
  movePaddle(state, p, state.paddleX); // file sửa tay có thể để thanh đỡ lòi khỏi sân
  return state;
}

export const STEP = 1 / 120; // tốc độ tối đa 510 đơn vị/giây: 4,25 mỗi bước, nhỏ hơn bán kính bóng
export type StepEvent = 'wall' | 'paddle' | 'lost' | 'board' | 'over' | { brick: number };

const MAX_PADDLE_ANGLE = Math.PI / 3;
const MAX_LAUNCH_ANGLE = Math.PI / 6;

function restOnPaddle(s: GameState): void {
  s.ball = { x: s.paddleX, y: PADDLE_Y - BALL_R, vx: 0, vy: 0 };
}

export function movePaddle(s: GameState, p: Params, x: number): void {
  s.paddleX = Math.max(p.paddleW / 2, Math.min(x, W - p.paddleW / 2));
  if (s.phase === 'serve') restOnPaddle(s);
}

function aim(s: GameState, p: Params, angle: number): void {
  const speed = speedFor(p, s.board);
  s.ball.vx = speed * Math.sin(angle);
  s.ball.vy = -speed * Math.cos(angle);
}

export function launch(s: GameState, p: Params): void {
  if (s.phase !== 'serve') return;
  const rng = createRng(s.rng);
  aim(s, p, (rng.next() * 2 - 1) * MAX_LAUNCH_ANGLE);
  s.rng = rng.state();
  s.phase = 'play';
}

/** Một bước: di chuyển, tường, gạch, thanh đỡ, rồi mất bóng. */
export function step(s: GameState, p: Params): StepEvent[] {
  if (s.phase !== 'play') return [];
  const events: StepEvent[] = [];
  const b = s.ball;
  b.x += b.vx * STEP;
  b.y += b.vy * STEP;

  let wall = false;
  if (b.x < BALL_R) { b.x = BALL_R; b.vx = Math.abs(b.vx); wall = true; }
  if (b.x > W - BALL_R) { b.x = W - BALL_R; b.vx = -Math.abs(b.vx); wall = true; }
  if (b.y < BALL_R) { b.y = BALL_R; b.vy = Math.abs(b.vy); wall = true; }
  if (wall) events.push('wall');

  let hit: { i: number; alongX: boolean; nx: number } | null = null, nearest = BALL_R * BALL_R;
  for (let i = 0; i < s.bricks.length; i++) {
    if (!s.bricks[i]) continue;
    const q = brickRect(i);
    const nx = b.x - Math.max(q.x, Math.min(b.x, q.x + BRICK_W));
    const ny = b.y - Math.max(q.y, Math.min(b.y, q.y + BRICK_H));
    const d2 = nx * nx + ny * ny;
    if (d2 >= nearest) continue;
    const inX = b.vx * nx < 0, inY = b.vy * ny < 0;       // đang tiến vào theo trục nào
    if (!inX && !inY && d2 > 0) continue;                 // đang rời đi
    nearest = d2;
    hit = { i, nx, alongX: inX && (!inY || Math.abs(nx) > Math.abs(ny)) };
  }
  if (hit) {
    const q = brickRect(hit.i);
    if (hit.alongX) { b.x = hit.nx > 0 ? q.x + BRICK_W + BALL_R : q.x - BALL_R; b.vx = -b.vx; }
    else { b.y = b.vy < 0 ? q.y + BRICK_H + BALL_R : q.y - BALL_R; b.vy = -b.vy; }
    s.bricks[hit.i] = 0;
    s.score += 10 * s.board;
    events.push({ brick: hit.i });
    if (!s.bricks.includes(1)) {
      const rng = createRng(s.rng);
      s.board++;
      s.bricks = makeBricks(s.board, rng);
      s.rng = rng.state();
      s.phase = 'serve';
      restOnPaddle(s);
      events.push('board');
      return events;
    }
  }

  if (b.vy > 0 && b.y + BALL_R >= PADDLE_Y && b.y <= PADDLE_Y + PADDLE_H / 2
    && Math.abs(b.x - s.paddleX) <= p.paddleW / 2 + BALL_R) {
    b.y = PADDLE_Y - BALL_R;
    aim(s, p, MAX_PADDLE_ANGLE * Math.max(-1, Math.min((b.x - s.paddleX) / (p.paddleW / 2), 1)));
    events.push('paddle');
  }

  if (b.y - BALL_R > H) {
    s.lives--;
    s.phase = s.lives > 0 ? 'serve' : 'over';
    if (s.phase === 'serve') restOnPaddle(s);
    events.push(s.phase === 'serve' ? 'lost' : 'over');
  }
  return events;
}

/** Chạy các bước cố định cho `dt` giây; `prev` là vị trí trước bước cuối, để vẽ nội suy. */
export function advance(s: GameState, p: Params, dt: number, carry: number):
{ carry: number; prev: { x: number; y: number }; events: StepEvent[] } {
  const events: StepEvent[] = [];
  // Khung không chạy bước nào (màn trên 120 Hz): lùi một bước theo vận tốc.
  let prev = { x: s.ball.x - s.ball.vx * STEP, y: s.ball.y - s.ball.vy * STEP };
  carry += dt;
  while (s.phase === 'play' && carry >= STEP) {
    prev = { x: s.ball.x, y: s.ball.y };
    events.push(...step(s, p));
    carry -= STEP;
  }
  if (s.phase !== 'play') return { carry: 0, prev: { x: s.ball.x, y: s.ball.y }, events };
  return { carry, prev, events };
}
