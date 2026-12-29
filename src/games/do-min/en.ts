import { plural, type Messages } from '../../i18n';
import type { CellView } from './logic';
import type { vi } from './vi';

const content = (view: CellView): string => {
  if (typeof view === 'number') return view ? plural('en', view, { one: '{n} mine nearby', other: '{n} mines nearby' }) : 'empty';
  return { closed: 'closed', flag: 'flagged', 'wrong-flag': 'wrong flag', mine: 'mine', exploded: 'exploded mine' }[view];
};

export const en: Messages<typeof vi> = {
  board: 'Minefield board',
  modeLabel: 'When you tap a tile',
  modeOpen: 'Open',
  modeFlag: 'Flag',
  hintTouch: 'Tap to open, hold to flag',
  hintMouse: 'Left click opens, right click flags',
  minesLeft: (n) =>
    n < 0
      ? plural('en', -n, { one: '{n} flag too many', other: '{n} flags too many' })
      : plural('en', n, { one: '{n} mine left', other: '{n} mines left' }),
  cell: (row, col, view) => `Row ${row + 1}, column ${col + 1}: ${content(view)}`,
  opened: (n, label) => `${plural('en', n, { one: '{n} tile opened', other: '{n} tiles opened' })}. ${label}`,
};
