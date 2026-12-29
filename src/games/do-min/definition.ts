import type { GameDefinition } from '../../core/types';
import cover from './cover.svg';

export const definition: GameDefinition = {
  id: 'do-min',
  kind: '2d',
  name: { vi: 'Dò Mìn', en: 'Minefield' },
  tagline: { vi: 'Đọc số, đoán mìn, mở hết ô an toàn.', en: 'Read the numbers, dodge the mines, open every safe tile.' },
  difficultyNotes: {
    vi: { easy: '8×10 ô, 10 mìn', medium: '10×16 ô, 25 mìn', hard: '12×22 ô, 50 mìn, có lúc phải đoán' },
    en: { easy: '8×10 tiles, 10 mines', medium: '10×16 tiles, 25 mines', hard: '12×22 tiles, 50 mines, sometimes a guess' },
  },
  cover,
  coverColor: '#19A974',
  metric: 'timeMs',
  better: 'lower',
  realtime: false,
  scoreDisplay: 'bar',
  saveVersion: 1,
  onAbandon: 'discard',
  loadHelp: () => import('./help').then((m) => m.help),
  load: () => import('./index').then((m) => m.gameModule),
};
