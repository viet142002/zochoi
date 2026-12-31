import { describe, expect, test } from 'vitest';
import { createRng } from '../../core/rng';
import { DIFFICULTIES } from '../../core/types';
import { LEVELS } from './difficulty';
import { advance, type Game, type GameEvent, newGame, restore, serialize, type Vec } from './logic';
import { findPath, type Maze, wallRects } from './maze';

/** Bàn không có vách trong. */
function room(size: number, holes: number[]): Game {
  const open = Array.from({ length: size * size }, (_, c) => (c % size < size - 1 ? 1 : 0) | (c < size * (size - 1) ? 2 : 0));
  const maze: Maze = { size, open, holes };
  return { maze, walls: wallRects(maze), ball: { x: 0.5, y: 0.5, vx: 0, vy: 0 }, falling: 0, won: false, acc: 0 };
}
function run(g: Game, input: Vec, seconds: number, hz = 60): GameEvent[] {
  const events: GameEvent[] = [];
  for (let i = 0; i < Math.round(seconds * hz); i++) events.push(...advance(g, input, 1 / hz));
  return events;
}
const still = { x: 0, y: 0 };

test('nghiêng phải thì bi lăn sang phải và không vượt 6 ô/giây', () => {
  const g = room(40, []);
  run(g, { x: 1, y: 0 }, 5);
  expect(g.ball.vx).toBeGreaterThan(5);
  expect(g.ball.vx).toBeLessThanOrEqual(6);
});

test('thả ra thì bi còn quán tính rồi chậm dần', () => {
  const g = room(40, []);
  run(g, { x: 1, y: 0 }, 1);
  const { x, vx } = g.ball;
  run(g, still, 1);
  expect(g.ball.x).toBeGreaterThan(x + 1);
  expect(g.ball.vx).toBeGreaterThan(0);
  expect(g.ball.vx).toBeLessThan(vx / 3);
});

test('60 Hz và 120 Hz cho cùng vị trí sau 3 giây', () => {
  const a = room(9, []);
  const b = room(9, []);
  run(a, { x: 0.7, y: 0.4 }, 3, 60);
  run(b, { x: 0.7, y: 0.4 }, 3, 120);
  expect(a.ball.x).toBeCloseTo(b.ball.x, 6);
  expect(a.ball.y).toBeCloseTo(b.ball.y, 6);
});

test('bi dừng sát tường, tâm cách mặt tường đúng 0.25', () => {
  const g = room(3, []);
  run(g, { x: -1, y: 0 }, 5);
  expect(g.ball.x).toBeCloseTo(0.31, 2);
});

test('va mạnh báo hit, tì vào tường thì không báo liên tục', () => {
  const g = room(9, []);
  const first = run(g, { x: 1, y: 0 }, 3).filter((e) => e.type === 'hit');
  expect(first.length).toBeGreaterThan(0);
  expect(first[0]).toMatchObject({ type: 'hit', speed: expect.any(Number) });
  run(g, { x: 1, y: 0 }, 3);
  expect(run(g, { x: 1, y: 0 }, 3)).toEqual([]);
});

test.each(DIFFICULTIES)('lực ngẫu nhiên 60 giây không đẩy bi lọt tường ở mức %s', (d) => {
  for (let seed = 0; seed < 20; seed++) {
    const g = newGame(d, createRng(seed));
    g.maze.holes = [];
    const rng = createRng(seed + 1000);
    let input = still;
    let bad = 0;
    for (let frame = 0; frame < 3600; frame++) {
      if (frame % 30 === 0) input = { x: rng.next() * 2 - 1, y: rng.next() * 2 - 1 };
      advance(g, input, 1 / 60);
      g.won = false;
      const { x, y } = g.ball;
      const edge = (v: number) => v < 0.3 || v > g.maze.size - 0.3;
      if (edge(x) || edge(y) || g.walls.some((r) => x > r.x0 && x < r.x1 && y > r.y0 && y < r.y1)) bad++;
    }
    expect(bad).toBe(0);
  }
});

test('rơi hố: báo fell, chìm 0.5 giây, rồi respawn ở (0.5, 0.5) với vận tốc 0', () => {
  const g = room(3, [4]);
  Object.assign(g.ball, { x: 1.5, y: 1.25, vx: 0, vy: 0 });
  expect(advance(g, still, 0.01)).toEqual([{ type: 'fell' }]);
  expect(run(g, still, 0.4)).toEqual([]);
  expect(run(g, still, 0.2)).toEqual([{ type: 'respawn' }]);
  expect(g.ball).toEqual({ x: 0.5, y: 0.5, vx: 0, vy: 0 });
});

test('tâm bi cách tâm hố 0.31 thì chưa rơi', () => {
  const g = room(3, [4]);
  Object.assign(g.ball, { x: 1.5, y: 1.19 });
  expect(advance(g, still, 0.1)).toEqual([]);
  expect(g.falling).toBe(0);
});

test('tới đích báo won đúng một lần, sau đó advance không làm gì', () => {
  const g = room(3, []);
  Object.assign(g.ball, { x: 2.5, y: 2.5 });
  expect(advance(g, still, 0.05)).toEqual([{ type: 'won' }]);
  expect(g.won).toBe(true);
  const at = { ...g.ball };
  expect(advance(g, { x: -1, y: 0 }, 1)).toEqual([]);
  expect(g.ball).toEqual(at);
});

test.each(DIFFICULTIES)('bot đi theo findPath thắng 50 mê cung ở mức %s mà không rơi hố', (d) => {
  for (let seed = 0; seed < 50; seed++) {
    const g = newGame(d, createRng(seed));
    const { size } = g.maze;
    const path = findPath(g.maze, true);
    let next = 1;
    let fell = 0;
    for (let frame = 0; frame < 7200 && !g.won; frame++) {
      const center = (c: number) => ({ x: (c % size) + 0.5, y: Math.floor(c / size) + 0.5 });
      let to = center(path[next]!);
      if (Math.hypot(to.x - g.ball.x, to.y - g.ball.y) < 0.2 && next < path.length - 1) to = center(path[++next]!);
      let x = (to.x - g.ball.x) * 4 - g.ball.vx;
      let y = (to.y - g.ball.y) * 4 - g.ball.vy;
      const len = Math.hypot(x, y);
      if (len > 1) [x, y] = [x / len, y / len];
      fell += advance(g, { x, y }, 1 / 60).filter((e) => e.type === 'fell').length;
    }
    expect({ seed, won: g.won, fell }).toEqual({ seed, won: true, fell: 0 });
  }
});

test('lưu và khôi phục đi tiếp giống hệt', () => {
  const a = newGame('medium', createRng(3));
  run(a, { x: 1, y: 0.5 }, 2);
  const saved = JSON.parse(JSON.stringify(serialize(a, 2000, 9)));
  const { game: b, elapsedMs, rng } = restore(saved);
  expect([elapsedMs, rng]).toEqual([2000, 9]);
  a.acc = 0;
  run(a, { x: -0.3, y: 1 }, 3);
  run(b, { x: -0.3, y: 1 }, 3);
  expect(b.ball).toEqual(a.ball);
});

test('serialize đi qua JSON không đổi kể cả khi vận tốc là -0', () => {
  const g = room(3, []);
  g.ball.vx = -0;
  const s = serialize(g, 1200, 7);
  expect(JSON.parse(JSON.stringify(s))).toEqual(s);
});

const ok = serialize(room(3, [4]), 100, 7);
describe('restore', () => {
  test('nhận dữ liệu tốt', () => {
    expect(restore(ok).game.walls.length).toBeGreaterThan(0);
  });
  test.each([
    null, {}, { ...ok, ball: { ...ok.ball, x: null } }, { ...ok, ball: { ...ok.ball, x: 99 } },
    { ...ok, ball: { ...ok.ball, vy: Number.NaN } }, { ...ok, falling: 9 }, { ...ok, rng: 1.5 },
    { ...ok, elapsedMs: -1 }, { ...ok, maze: { ...ok.maze, open: [1] } }, { ...ok, maze: { ...ok.maze, holes: [999] } },
    { ...ok, maze: { ...ok.maze, size: 1000 } },
  ])('restore ném lỗi với dữ liệu hỏng %#', (bad) => {
    expect(() => restore(bad)).toThrow('Ván Bi Mê Cung bị hỏng');
  });
});

test('LEVELS dùng đúng cỡ bàn', () => {
  expect(newGame('hard', createRng(1)).maze.size).toBe(LEVELS.hard.size);
});
