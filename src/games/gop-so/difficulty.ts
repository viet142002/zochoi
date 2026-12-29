import type { Difficulty } from '../../core/types';

export interface BoardConfig { size: number; stones: number }

export const CONFIG: Record<Difficulty, BoardConfig> = {
  easy: { size: 5, stones: 0 },
  medium: { size: 4, stones: 0 },
  hard: { size: 4, stones: 1 },
};
