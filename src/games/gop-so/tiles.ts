import type { MoveResult } from './logic';

export interface Tile { id: number; index: number; value: number; kind: 'still' | 'new' | 'merged' | 'ghost' }

export function tilesFrom(cells: readonly number[], firstId = 0): Tile[] {
  return cells.flatMap((value, index) => (value ? [{ value, index }] : []))
    .map((t, i) => ({ ...t, id: firstId + i, kind: 'still' as const }));
}

// Giữ nguyên thứ tự ô cũ, ô mới thêm ở cuối: đổi chỗ phần tử DOM sẽ làm mất transition,
// và ô merged nằm sau hai ghost nên che chúng khi trượt xong.
export function advanceTiles(tiles: readonly Tile[], { state, slides, merged, spawned }: MoveResult): Tile[] {
  let id = Math.max(-1, ...tiles.map((t) => t.id));
  const to = new Map(slides.map((s) => [s.from, s.to]));
  const kept = tiles.filter((t) => t.kind !== 'ghost').map((t): Tile => {
    const index = to.get(t.index) ?? t.index; // ô đá không có trong slides
    return { ...t, index, kind: merged.includes(index) ? 'ghost' : 'still' };
  });
  return [
    ...kept,
    ...merged.map((index): Tile => ({ id: ++id, index, value: state.cells[index]!, kind: 'merged' })),
    { id: ++id, index: spawned.index, value: spawned.value, kind: 'new' },
  ];
}
