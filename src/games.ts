import type { GameDefinition } from './core/types';
import { definition as gopSo } from './games/gop-so/definition';
import { definition as mau } from './games/mau/definition';

const released: GameDefinition[] = []; // đã qua cổng máy thật
const candidates: GameDefinition[] = [gopSo]; // chỉ có trong bản test và bản thử
const all = [...released, ...candidates];
// Game mẫu có trong bản test, và trong bản thử cho đến khi có game thật đầu tiên.
const withSample = import.meta.env.MODE === 'test' || all.length === 0;
export const GAMES: readonly GameDefinition[] =
  import.meta.env.MODE === 'production' ? released : withSample ? [...all, mau] : all;

export function findGame(id: string): GameDefinition | undefined {
  return GAMES.find((g) => g.id === id);
}
