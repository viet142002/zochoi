import type { GameDefinition } from '../../core/types';
import cover from './cover.svg';

export const definition: GameDefinition = {
  id: 'luot-lan',
  kind: '3d',
  name: { vi: 'Lướt Làn', en: 'Lane Rush' },
  tagline: { vi: 'Chạy xa nhất, đừng đâm vật cản', en: 'Run far, don’t crash' },
  difficultyNotes: {
    vi: {
      easy: '10 đến 20 m/giây, vật cản cách 24 m',
      medium: '14 đến 28 m/giây, vật cản cách 22 m',
      hard: '18 đến 36 m/giây, vật cản cách 20 m',
    },
    en: {
      easy: '10 to 20 m/s, obstacles 24 m apart',
      medium: '14 to 28 m/s, obstacles 22 m apart',
      hard: '18 to 36 m/s, obstacles 20 m apart',
    },
  },
  cover,
  coverColor: '#8FD3FF',
  metric: 'distance',
  better: 'higher',
  realtime: true,
  scoreDisplay: 'bar',
  saveVersion: 1,
  onAbandon: 'record',
  loadHelp: () => import('./help').then((m) => m.help),
  load: () => import('./index').then((m) => m.gameModule),
};
