import type { Rng } from '../../core/rng';
import type { SwipeDirection } from '../../core/swipe';
import type { BoardConfig } from './difficulty';

export const STONE = -1;
export const MAX_UNDOS = 3;
export const GOAL = 2048;

export interface Snapshot { cells: number[]; score: number; rng: number }
export interface GameState extends Snapshot { undosLeft: number; reachedGoal: boolean; history: Snapshot[] }
export interface Slide { from: number; to: number }
export interface SlideResult { cells: number[]; gained: number; slides: Slide[]; merged: number[]; moved: boolean }

export function spawn(cells: number[], rng: Rng): { index: number; value: 2 | 4 } {
  const empty = cells.flatMap((v, i) => (v === 0 ? [i] : []));
  const index = empty[rng.int(empty.length)]!;
  const value = rng.next() < 0.9 ? 2 : 4;
  cells[index] = value;
  return { index, value };
}

export function newGame({ size, stones }: BoardConfig, rng: Rng): GameState {
  const cells: number[] = Array(size * size).fill(0);
  const corners = [0, size - 1, size * (size - 1), size * size - 1];
  for (let i = 0; i < stones; i++) {
    const free = cells.flatMap((v, at) => (v === 0 && !corners.includes(at) ? [at] : []));
    cells[free[rng.int(free.length)]!] = STONE;
  }
  spawn(cells, rng);
  spawn(cells, rng);
  return { cells, score: 0, rng: rng.state(), undosLeft: MAX_UNDOS, reachedGoal: false, history: [] };
}

export function slide(cells: readonly number[], size: number, dir: SwipeDirection): SlideResult {
  const vertical = dir === 'up' || dir === 'down';
  const reversed = dir === 'right' || dir === 'down';
  const out: number[] = cells.map((v) => (v === STONE ? STONE : 0));
  const slides: Slide[] = [];
  const merged: number[] = [];
  let gained = 0;

  for (let line = 0; line < size; line++) {
    // k = 0 là ô ở phía đang đẩy tới.
    const at = (k: number) => {
      const step = reversed ? size - 1 - k : k;
      return vertical ? step * size + line : line * size + step;
    };
    let next = 0; // chỗ đặt kế tiếp
    let open = -1; // ô còn được gộp
    for (let k = 0; k < size; k++) {
      const from = at(k);
      const value = cells[from]!;
      if (value === STONE) {
        next = k + 1;
        open = -1;
      } else if (value !== 0) {
        if (open >= 0 && out[open] === value) {
          out[open] = value * 2;
          gained += value * 2;
          merged.push(open);
          slides.push({ from, to: open });
          open = -1;
        } else {
          open = at(next++);
          out[open] = value;
          slides.push({ from, to: open });
        }
      }
    }
  }
  return { cells: out, gained, slides, merged, moved: slides.some((s) => s.from !== s.to) };
}

export function hasMoves(cells: readonly number[], size: number): boolean {
  return cells.some((v, i) => {
    if (v === 0) return true;
    if (v === STONE) return false;
    return (i % size < size - 1 && cells[i + 1] === v) || cells[i + size] === v;
  });
}
