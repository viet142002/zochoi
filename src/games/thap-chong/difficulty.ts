import type { Difficulty } from '../../core/types';

export interface TowerParams { speed: number; tolerance: number } // đơn vị/giây, đơn vị

export const PARAMS: Record<Difficulty, TowerParams> = {
  easy: { speed: 2, tolerance: 0.24 },
  medium: { speed: 3, tolerance: 0.12 },
  hard: { speed: 4, tolerance: 0.09 },
};
