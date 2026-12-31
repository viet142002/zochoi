import { type Messages, plural } from '../../i18n';
import type { vi } from './vi';

export const en: Messages<typeof vi> = {
  chooseTitle: 'How do you want to move the marble?',
  chooseTilt: 'Tilt your device',
  chooseDrag: 'Drag',
  recenter: 'Reset balance',
  useTilt: 'Use tilt',
  useDrag: 'Use drag',
  denied: 'Motion access is off. Drag to roll the marble.',
  silent: 'No tilt data from this device. Drag to roll the marble.',
  fell: 'The marble fell in a hole and is back at the start',
  board: (size, holes) => `${size}×${size} maze, ${plural('en', holes, { one: '{n} hole', other: '{n} holes' })}`,
};
