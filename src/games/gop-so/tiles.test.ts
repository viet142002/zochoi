import { expect, test } from 'vitest';
import { createRng } from '../../core/rng';
import type { SwipeDirection } from '../../core/swipe';
import { CONFIG } from './difficulty';
import { move, newGame, STONE, type GameState } from './logic';
import { advanceTiles, tilesFrom } from './tiles';

const state = (first: number[]): GameState => ({
  ...newGame(CONFIG.medium, createRng(1)), cells: [...first, ...Array(16 - first.length).fill(0)],
});

test('ô trượt giữ mã cũ và đổi vị trí', () => {
  const s = state([0, 0, 2, 0]);
  const before = tilesFrom(s.cells);
  const after = advanceTiles(before, move(s, 4, 'left')!);
  expect(after.find((x) => x.id === before[0]!.id)).toMatchObject({ index: 0, kind: 'still' });
});

test('khi gộp: hai ô cũ thành ghost ở đích, thêm một ô merged có mã mới', () => {
  const s = state([2, 2]);
  const before = tilesFrom(s.cells);
  const after = advanceTiles(before, move(s, 4, 'left')!);
  expect(after.filter((x) => x.index === 0).map((x) => [x.kind, x.value])).toEqual([['ghost', 2], ['ghost', 2], ['merged', 4]]);
  expect(before.map((x) => x.id)).not.toContain(after.find((x) => x.kind === 'merged')!.id);
});

test('nước kế tiếp bỏ hết ghost của nước trước', () => {
  const s = state([2, 2]);
  const first = move(s, 4, 'left')!;
  const next = advanceTiles(advanceTiles(tilesFrom(s.cells), first), move(first.state, 4, 'down')!);
  expect(next.filter((x) => x.kind === 'ghost')).toEqual([]);
});

function play(check: (tiles: ReturnType<typeof tilesFrom>, s: GameState) => void) {
  let s = newGame(CONFIG.hard, createRng(1));
  let tiles = tilesFrom(s.cells);
  const dirs: SwipeDirection[] = ['left', 'up', 'right', 'down'];
  let moves = 0;
  for (let i = 0; moves < 50 && i < 200; i++) {
    const r = move(s, 4, dirs[i % 4]!);
    if (!r) continue;
    s = r.state;
    tiles = advanceTiles(tiles, r);
    moves++;
    check(tiles, s);
  }
  expect(moves).toBe(50);
}

test('các ô không phải ghost khớp với cells sau 50 nước, mã không trùng', () =>
  play((tiles, s) => {
    const cells = Array(16).fill(0);
    for (const x of tiles) if (x.kind !== 'ghost') cells[x.index] = x.value;
    expect(cells).toEqual(s.cells);
    expect(tiles.filter((x) => x.kind !== 'ghost')).toHaveLength(s.cells.filter(Boolean).length);
    expect(new Set(tiles.map((x) => x.id)).size).toBe(tiles.length);
  }));

test('ô đá không đổi vị trí', () => {
  const first = tilesFrom(newGame(CONFIG.hard, createRng(1)).cells).find((x) => x.value === STONE)!;
  play((tiles) => expect(tiles.filter((x) => x.value === STONE)).toEqual([first]));
});
