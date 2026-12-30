import type { Messages } from '../../i18n';
import type { vi } from './vi';

export const en: Messages<typeof vi> = {
  board: 'Board, 15 rows by 15 columns',
  yourTurn: 'Your turn',
  thinking: 'Computer is thinking…',
  aiming: (r, c) => `Aiming at row ${r}, column ${c}`,
  aimHint: (r, c) => `Aiming at row ${r}, column ${c}. Tap again to place.`,
  place: 'Place',
  machineMoved: (r, c) => `Computer played row ${r}, column ${c}. Your turn.`,
  cell: (r, c, what) => `Row ${r}, column ${c}, ${what}`,
  empty: 'empty',
  mine: 'your X',
  theirs: 'computer’s O',
  lastMove: 'last move',
};
