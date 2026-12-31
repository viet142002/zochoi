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
  return {
    board: s.board, bricks: [...s.bricks], score: s.score, lives: s.lives, paddleX: s.paddleX,
    phase: s.phase, ball: { x: bx, y, vx, vy }, rng: s.rng,
  };
}
