import type { GameDefinition } from './core/types';
import { definition as biMeCung } from './games/bi-me-cung/definition';
import { definition as coCaro } from './games/co-caro/definition';
import { definition as doMin } from './games/do-min/definition';
import { definition as gopSo } from './games/gop-so/definition';
import { definition as luotLan } from './games/luot-lan/definition';
import { definition as mau } from './games/mau/definition';
import { definition as phaGach } from './games/pha-gach/definition';
import { definition as ranSanMoi } from './games/ran-san-moi/definition';
import { definition as sudoku } from './games/sudoku/definition';
import { definition as thapChong } from './games/thap-chong/definition';

const released: GameDefinition[] = [gopSo]; // đã qua cổng máy thật
const candidates: GameDefinition[] = [doMin, thapChong, coCaro, sudoku, phaGach, luotLan, biMeCung, ranSanMoi]; // chỉ có trong bản test và bản thử
// Game mẫu có trong bản test, và trong bản thử cho đến khi có game thật đầu tiên.
// Viết thẳng một biểu thức để bản chính chỉ còn `released`, bundler bỏ được code của `candidates`.
export const GAMES: readonly GameDefinition[] =
  import.meta.env.MODE === 'production' ? released
    : import.meta.env.MODE === 'test' || released.length + candidates.length === 0
      ? [...released, ...candidates, mau]
      : [...released, ...candidates];

export function findGame(id: string): GameDefinition | undefined {
  return GAMES.find((g) => g.id === id);
}
