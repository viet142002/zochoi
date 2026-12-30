import type { Messages } from '../../i18n';
import type { vi } from './vi';

export const en: Messages<typeof vi> = {
  board: (n) => `Board, ${n} rows by ${n} columns`,
  yourTurn: 'Your turn',
  thinking: 'Computer is thinking…',
  machineMoved: (r, c) => `Computer played row ${r}, column ${c}. Your turn.`,
  cell: (r, c, what) => `Row ${r}, column ${c}, ${what}`,
  empty: 'empty',
  mine: 'your X',
  theirs: 'computer’s O',
  lastMove: 'last move',
};
