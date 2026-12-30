import { plural, type Messages } from '../../i18n';
import type { vi } from './vi';

export const en: Messages<typeof vi> = {
  board: 'Sudoku board',
  pad: 'Number pad',
  hint: 'Tap a cell, then a number',
  remaining: (n) => plural('en', n, { one: '{n} empty cell', other: '{n} empty cells' }),
  fullWithDuplicates: 'The board is full but has duplicates',
  notes: 'Notes',
  notesOn: 'on',
  notesOff: 'off',
  erase: 'Erase',
  undo: 'Undo',
  position: (row, col) => `Row ${row}, column ${col}`,
  empty: 'empty',
  given: 'given',
  duplicate: 'duplicate',
  number: (d) => `${d}`,
  noteList: (list) => `notes ${list}`,
};
