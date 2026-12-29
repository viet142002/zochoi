import type { GameDefinition } from '../../core/types';
import cover from './cover.svg';

export const definition: GameDefinition = {
  id: 'thap-chong',
  kind: '3d',
  name: { vi: 'Tháp Chồng', en: 'Stack Tower' },
  tagline: { vi: 'Thả khối đúng lúc để xếp tháp thật cao.', en: 'Drop each block on time to build a tall tower.' },
  difficultyNotes: {
    vi: {
      easy: 'Khối chạy chậm, lệch ít vẫn tính khớp',
      medium: 'Khối chạy vừa, cần canh chuẩn hơn',
      hard: 'Khối chạy nhanh, gần như không được lệch',
    },
    en: {
      easy: 'Slow blocks, small misses still count',
      medium: 'Medium speed, less room for error',
      hard: 'Fast blocks, almost no room for error',
    },
  },
  cover,
  coverColor: '#B9A7FF',
  metric: 'floors',
  better: 'higher',
  realtime: true,
  scoreDisplay: 'center',
  saveVersion: 1,
  onAbandon: 'record',
  loadHelp: () => import('./help').then((m) => m.help),
  load: () => import('./index').then((m) => m.gameModule),
};
