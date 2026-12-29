import type { GameDefinition } from '../../core/types';
import cover from './cover.svg';

export const definition: GameDefinition = {
  id: 'mau',
  kind: '2d',
  name: { vi: 'Game Mẫu', en: 'Sample Game' },
  tagline: { vi: 'Bấm nút để cộng điểm.', en: 'Press the button to score.' },
  difficultyNotes: {
    vi: { easy: 'Giống hai mức kia', medium: 'Giống hai mức kia', hard: 'Giống hai mức kia' },
    en: { easy: 'Same as the other levels', medium: 'Same as the other levels', hard: 'Same as the other levels' },
  },
  cover,
  coverColor: '#FFC53D',
  metric: 'score',
  better: 'higher',
  realtime: false,
  scoreDisplay: 'bar',
  saveVersion: 1,
  onAbandon: 'record',
  loadHelp: () => import('./help').then((m) => m.help),
  load: () => import('./index').then((m) => m.gameModule),
};
