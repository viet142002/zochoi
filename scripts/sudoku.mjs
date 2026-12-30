// Tạo src/games/sudoku/puzzles.json với hạt giống cố định. Chạy: npm run sudoku
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { createRng } from '../src/core/rng.ts';
import { LEVELS } from '../src/games/sudoku/difficulty.ts';
import { makePuzzle } from '../src/games/sudoku/solver.ts';

const COUNT = 200;
const rng = createRng(5);
const puzzles = {};
for (const [level, { givens, grade }] of Object.entries(LEVELS)) {
  const started = Date.now();
  const found = new Set();
  let tries = 0;
  for (; found.size < COUNT; tries++) {
    const p = makePuzzle(rng, givens, grade);
    if (p) found.add(p);
  }
  puzzles[level] = [...found];
  console.log(`${level}: ${tries} lần thử, ${((Date.now() - started) / 1000).toFixed(1)} giây`);
}
writeFileSync(new URL('../src/games/sudoku/puzzles.json', import.meta.url), `${JSON.stringify(puzzles, null, 2)}\n`);
console.log(`SHA-256: ${createHash('sha256').update(JSON.stringify(puzzles)).digest('hex')}`);
