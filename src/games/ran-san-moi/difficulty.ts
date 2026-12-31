import type { Difficulty } from '../../core/types';

export interface Params { wrap: boolean; obstacles: number; startMs: number; stepMs: number; minMs: number }

export const PARAMS: Record<Difficulty, Params> = {
  easy: { wrap: true, obstacles: 0, startMs: 220, stepMs: 2, minMs: 130 },
  medium: { wrap: false, obstacles: 0, startMs: 170, stepMs: 2, minMs: 95 },
  hard: { wrap: false, obstacles: 12, startMs: 140, stepMs: 2, minMs: 80 },
};
