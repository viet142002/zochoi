import type { GameDefinition } from '../../core/types';
import cover from './cover.svg';

export const definition: GameDefinition = {
  id: 'bi-me-cung',
  kind: '3d',
  name: { vi: 'Bi Mê Cung', en: 'Marble Maze' },
  tagline: { vi: 'Lăn bi tới ô xanh, tránh các hố', en: 'Roll the marble to the green spot, avoid the holes' },
  difficultyNotes: {
    vi: { easy: 'Bàn 7×7, không có hố', medium: 'Bàn 11×11, 4 hố', hard: 'Bàn 15×15, 10 hố' },
    en: { easy: '7×7 board, no holes', medium: '11×11 board, 4 holes', hard: '15×15 board, 10 holes' },
  },
  cover,
  coverColor: '#FFC53D',
  metric: 'timeMs',
  better: 'lower',
  realtime: true,
  scoreDisplay: 'bar',
  saveVersion: 1,
  onAbandon: 'discard',
  loadHelp: () => import('./help').then((m) => m.help),
  load: () => import('./index').then((m) => m.gameModule),
};
