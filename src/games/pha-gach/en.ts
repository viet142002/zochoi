import type { Messages } from '../../i18n';
import { plural } from '../../i18n/format';
import type { vi } from './vi';

export const en: Messages<typeof vi> = {
  lives: (n) => plural('en', n, { one: '{n} life', other: '{n} lives' }),
  board: (n) => plural('en', n, { one: 'Board {n}', other: 'Board {n}' }),
  launchHint: 'Tap or press Space to launch the ball',
  lost: (n) => plural('en', n, { one: 'Ball lost. {n} life left.', other: 'Ball lost. {n} lives left.' }),
  nextBoard: (n) => plural('en', n, { one: 'Now on board {n}.', other: 'Now on board {n}.' }),
  field: 'Brick Breaker field. Use the left and right arrows to move the paddle, Space to launch the ball.',
};
