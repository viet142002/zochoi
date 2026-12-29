import type { GameDefinition } from '../../core/types';
import cover from './cover.svg';

export const definition: GameDefinition = {
  id: 'gop-so',
  kind: '2d',
  name: { vi: 'Gộp Số', en: 'Number Merge' },
  tagline: { vi: 'Vuốt để gộp hai ô cùng số.', en: 'Swipe to merge matching tiles.' },
  difficultyNotes: {
    vi: { easy: 'Lưới 5×5, rộng chỗ', medium: 'Lưới 4×4', hard: 'Lưới 4×4, có một ô đá cố định' },
    en: { easy: '5×5 board, plenty of room', medium: '4×4 board', hard: '4×4 board with one fixed stone' },
  },
  cover,
  coverColor: '#FF6B57',
  metric: 'score',
  better: 'higher',
  realtime: false,
  scoreDisplay: 'bar',
  saveVersion: 1,
  onAbandon: 'record',
  loadHelp: () => import('./help').then((m) => m.help),
  load: () => import('./index').then((m) => m.gameModule),
};
