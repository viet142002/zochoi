import { expect, test } from 'vitest';
import { DIFFICULTIES } from '../../core/types';
import { LEVELS } from './difficulty';
import puzzles from './puzzles.json';
import { grade, solutions } from './solver';

const LOCKED = '8aceb284cfc00708b290f9018b5c9d1ff7344b66012e8266e3c3e698655d0b58'; // SHA-256 do scripts/sudoku.mjs in ra

test.each(DIFFICULTIES)('%s: 200 đề đúng số ô, đúng bậc, đúng một lời giải', (d) => {
  expect(puzzles[d]).toHaveLength(200);
  for (const p of puzzles[d]) {
    expect(p).toMatch(/^[0-9]{81}$/);
    expect(p.replaceAll('0', '')).toHaveLength(LEVELS[d].givens);
    expect(solutions(p, 2)).toHaveLength(1);
    expect(grade(p)).toBe(LEVELS[d].grade);
  }
}, 20_000);
test('không có đề trùng nhau', () => {
  expect(new Set(DIFFICULTIES.flatMap((d) => puzzles[d])).size).toBe(600);
});
test('bộ đề đã khóa: sau khi phát hành chỉ được nối thêm vào cuối', async () => {
  const bytes = new TextEncoder().encode(JSON.stringify(puzzles));
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  expect(Array.from(hash, (b) => b.toString(16).padStart(2, '0')).join('')).toBe(LOCKED);
});
