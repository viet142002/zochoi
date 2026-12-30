import type { GameDefinition } from '../../core/types';
import cover from './cover.svg';

export const definition: GameDefinition = {
  id: 'sudoku',
  kind: '2d',
  name: { vi: 'Sudoku', en: 'Sudoku' },
  tagline: {
    vi: 'Điền số 1 đến 9, không trùng trong hàng, cột và khối',
    en: 'Fill in 1 to 9 with no repeats in any row, column or box',
  },
  difficultyNotes: {
    vi: {
      easy: '40 số cho sẵn, chỉ cần tìm ô còn một khả năng',
      medium: '32 số cho sẵn, cần loại trừ theo khối và cặp số',
      hard: '26 số cho sẵn, cần bộ ba hoặc X-Wing',
    },
    en: {
      easy: '40 numbers given, just find cells with one option',
      medium: '32 numbers given, needs box elimination and pairs',
      hard: '26 numbers given, needs triples or X-Wing',
    },
  },
  cover,
  coverColor: '#FFC53D',
  metric: 'timeMs',
  better: 'lower',
  realtime: false,
  scoreDisplay: 'bar',
  saveVersion: 1,
  onAbandon: 'discard',
  loadHelp: () => import('./help').then((m) => m.help),
  load: () => import('./index').then((m) => m.gameModule),
};
