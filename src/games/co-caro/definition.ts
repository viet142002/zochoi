import type { GameDefinition } from '../../core/types';
import cover from './cover.svg';

export const definition: GameDefinition = {
  id: 'co-caro',
  kind: '2d',
  name: { vi: 'Cờ Caro', en: 'Gomoku' },
  tagline: { vi: 'Xếp 5 quân liên tiếp trước máy', en: 'Get 5 in a row before the computer' },
  difficultyNotes: {
    vi: { easy: 'Máy tính 1 nước, đôi khi đi bừa', medium: 'Máy tính trước 2 nước', hard: 'Máy tính trước 4 nước, nghĩ tối đa 1,5 giây' },
    en: {
      easy: 'Looks 1 move ahead, sometimes plays at random', medium: 'Looks 2 moves ahead',
      hard: 'Looks 4 moves ahead, thinks for up to 1.5 seconds',
    },
  },
  cover,
  coverColor: '#8FD3FF',
  metric: 'streak',
  better: 'higher',
  realtime: false,
  scoreDisplay: 'bar',
  saveVersion: 2,
  onAbandon: 'loss',
  loadHelp: () => import('./help').then((m) => m.help),
  load: () => import('./index').then((m) => m.gameModule),
};
