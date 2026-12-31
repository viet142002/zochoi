import { describe, expect, test } from 'vitest';
import { createRng } from '../../core/rng';
import { DIFFICULTIES } from '../../core/types';
import { LEVELS } from './difficulty';
import { EAST, findPath, generateMaze, type Maze, neighbors, SOUTH, wallRects } from './maze';

function reachable(m: Maze, from: number): Set<number> {
  const seen = new Set([from]);
  for (const c of seen) for (const n of neighbors(m, c)) seen.add(n);
  return seen;
}

describe.each(DIFFICULTIES)('%s', (d) => {
  const level = LEVELS[d];
  const mazes = Array.from({ length: 500 }, (_, s) => generateMaze(level, createRng(s)));
  test('mọi ô thông nhau và không có vòng', () => {
    for (const m of mazes) {
      const links = m.open.reduce((n, b) => n + (b & 1) + ((b >> 1) & 1), 0);
      expect(links).toBe(level.size ** 2 - 1);
      expect(reachable(m, 0).size).toBe(level.size ** 2);
    }
  });
  test('đủ số hố, không trùng, không ở xuất phát, đích hay ô sát xuất phát', () => {
    for (const m of mazes) {
      expect(new Set(m.holes).size).toBe(level.holes);
      for (const c of [0, level.size ** 2 - 1, ...neighbors(m, 0)]) expect(m.holes).not.toContain(c);
    }
  });
  test('có đường tới đích tránh mọi hố, độ dài trong khoảng của mức', () => {
    for (const m of mazes) {
      const n = findPath(m, true).length;
      expect(n).toBeGreaterThanOrEqual(level.minPath);
      expect(n).toBeLessThanOrEqual(level.maxPath);
    }
  });
  test('ít nhất nửa số hố, làm tròn lên, nằm sát đường đi', () => {
    for (const m of mazes) {
      const path = new Set(findPath(m, false));
      for (const h of m.holes) expect(path.has(h)).toBe(false);
      const near = m.holes.filter((h) => neighbors(m, h).some((n) => path.has(n)));
      expect(near.length).toBeGreaterThanOrEqual(Math.ceil(level.holes / 2));
    }
  });
});

test('cùng hạt giống cho cùng mê cung', () => {
  expect(generateMaze(LEVELS.hard, createRng(5))).toEqual(generateMaze(LEVELS.hard, createRng(5)));
});

test('findPath tránh hố trả [] khi hố chặn đường', () => {
  expect(findPath({ size: 2, open: [EAST, SOUTH, 0, 0], holes: [1] }, true)).toEqual([]);
  expect(findPath({ size: 2, open: [EAST, SOUTH, 0, 0], holes: [1] }, false)).toEqual([0, 1, 3]);
});

test('wallRects gộp đoạn liền nhau: 2×2 không vách trong có đúng 4 tường biên', () => {
  const r = wallRects({ size: 2, open: [3, 2, 1, 0], holes: [] });
  expect(r).toHaveLength(4);
  expect(r).toContainEqual({ x0: -0.06, y0: -0.06, x1: 2.06, y1: 0.06 });
});
