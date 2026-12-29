import { render } from 'preact';
import { afterEach, expect, test } from 'vitest';
import { createRng } from '../../core/rng';
import { CONFIG } from './difficulty';
import { newGame, type GameState } from './logic';
import { tilesFrom } from './tiles';
import { GameView } from './view';
import { vi } from './vi';

const el = document.body.appendChild(document.createElement('div'));
afterEach(() => render(null, el));

const base = newGame(CONFIG.hard, createRng(1));
const calls: string[] = [];
function show(over: Partial<GameState> = {}) {
  const state = { ...base, ...over };
  render(
    <GameView t={vi} locale="vi" difficulty="hard" size={4} state={state} tiles={tilesFrom(state.cells)}
      onMove={(d) => calls.push(d)} onUndo={() => calls.push('undo')} />,
    el,
  );
}
const undoButton = () => el.querySelector('.gop-so-undo')!;

test('lưới có đúng số hàng, ô và nhãn', () => {
  show();
  expect(el.querySelectorAll('[role=grid] > [role=row]')).toHaveLength(4);
  const labels = [...el.querySelectorAll('[role=gridcell]')].map((c) => c.getAttribute('aria-label'));
  expect(labels).toHaveLength(16);
  expect(labels[0]).toBe('Hàng 1, cột 1: 2');
  expect(labels[1]).toBe('Hàng 1, cột 2: trống');
  expect(labels[9]).toBe('Hàng 3, cột 2: ô đá');
});

test('lưới có data-autofocus và tabindex 0, lớp ô có aria-hidden', () => {
  show();
  const grid = el.querySelector('[role=grid]')!;
  expect(grid.hasAttribute('data-autofocus')).toBe(true);
  expect(grid.getAttribute('tabindex')).toBe('0');
  expect(el.querySelector('.gop-so-tiles')!.getAttribute('aria-hidden')).toBe('true');
});

test('nút Hoàn tác dùng aria-disabled khi không lùi được, không bao giờ có thuộc tính disabled', () => {
  const past = [{ cells: base.cells, score: 0, rng: 1 }];
  for (const [over, off] of [
    [{}, 'true'], [{ history: past }, 'false'], [{ history: past, undosLeft: 0 }, 'true'],
  ] as const) {
    show(over);
    expect(undoButton().getAttribute('aria-disabled')).toBe(off);
    expect(undoButton().hasAttribute('disabled')).toBe(false);
  }
});

test('chưa đạt 2048 hiện hint, đạt rồi hiện goal', () => {
  show();
  expect(el.textContent).toContain(vi.hint);
  show({ reachedGoal: true });
  expect(el.textContent).toContain(vi.goal);
  expect(el.textContent).not.toContain(vi.hint);
});

test('bốn nút hướng gọi onMove với đúng hướng', () => {
  show();
  calls.length = 0;
  el.querySelectorAll<HTMLElement>('.gop-so-dirs button').forEach((b) => b.click());
  expect(calls).toEqual(['left', 'up', 'right', 'down']);
});
