import type { GameDefinition } from '../../core/types';
import cover from './cover.svg';

export const definition: GameDefinition = {
  id: 'ran-san-moi',
  kind: '2d',
  name: { vi: 'Rắn Săn Mồi', en: 'Snake' },
  tagline: { vi: 'Ăn mồi, dài ra, đừng cắn vào mình.', en: 'Eat, grow and don’t bite yourself.' },
  difficultyNotes: {
    vi: {
      easy: 'Đi xuyên tường, rắn chậm',
      medium: 'Đụng tường là thua, rắn vừa',
      hard: 'Đụng tường là thua, có vật cản, rắn nhanh',
    },
    en: {
      easy: 'Pass through walls, slow snake',
      medium: 'Walls end the game, medium snake',
      hard: 'Walls and obstacles, fast snake',
    },
  },
  cover,
  coverColor: '#B9A7FF',
  metric: 'score',
  better: 'higher',
  realtime: true,
  scoreDisplay: 'bar',
  saveVersion: 1,
  onAbandon: 'record',
  loadHelp: () => import('./help').then((m) => m.help),
  load: () => import('./index').then((m) => m.gameModule),
};
