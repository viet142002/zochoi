import type { Messages } from '../../i18n';
import type { vi } from './vi';

export const en: Messages<typeof vi> = {
  board: (size) => `${size}×${size} board`,
  cell: (row, col, content) => `Row ${row}, column ${col}: ${content}`,
  empty: 'empty',
  stone: 'stone',
  hint: 'Swipe or use the arrow keys to merge matching tiles',
  goal: 'You made 2048! Keep going for more points.',
  undo: (left) => `Undo · ${left} left`,
  undone: 'Went back one move.',
  gained: (points) => `${points} points added.`,
  spawned: (value, row, col) => `New tile: ${value} at row ${row}, column ${col}.`,
  noMove: 'No tile moved.',
  moves: 'Move tiles',
  left: 'Left',
  up: 'Up',
  right: 'Right',
  down: 'Down',
};
