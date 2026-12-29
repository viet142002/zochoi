import type { Messages } from '../../i18n';
import type { vi } from './vi';

export const en: Messages<typeof vi> = {
  add: '+1',
  end: 'End game',
  fail: 'Report error',
  seed: (n) => `Seed: ${n}`,
};
