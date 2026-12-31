import type { GameDefinition } from '../../core/types';
import cover from './cover.svg';

export const definition: GameDefinition = {
  id: 'pha-gach',
  kind: '2d',
  name: { vi: 'Phá Gạch', en: 'Brick Breaker' },
  tagline: { vi: 'Đỡ bóng, phá hết gạch.', en: 'Keep the ball up and clear the bricks.' },
  difficultyNotes: {
    vi: {
      easy: '5 mạng, bóng chậm, thanh đỡ dài',
      medium: '3 mạng, bóng vừa',
      hard: '2 mạng, bóng nhanh, thanh đỡ ngắn',
    },
    en: {
      easy: '5 lives, slow ball, long paddle',
      medium: '3 lives, medium ball',
      hard: '2 lives, fast ball, short paddle',
    },
  },
  cover,
  coverColor: '#FF6B57',
  metric: 'score',
  better: 'higher',
  realtime: true,
  scoreDisplay: 'bar',
  saveVersion: 1,
  onAbandon: 'record',
  loadHelp: () => import('./help').then((m) => m.help),
  load: () => import('./index').then((m) => m.gameModule),
};
