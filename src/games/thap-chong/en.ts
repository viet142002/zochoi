import type { Messages } from '../../i18n';
import { plural } from '../../i18n/format';
import type { vi } from './vi';

export const en: Messages<typeof vi> = {
  hintTouch: 'Tap to drop the block',
  hintKeyboard: 'Press Space or left click to drop the block',
  dropLabel: 'Drop the block',
  floorsSpoken: (n) => plural('en', n, { one: '{n} floor', other: '{n} floors' }),
};
