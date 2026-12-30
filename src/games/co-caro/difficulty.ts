import type { Difficulty } from '../../core/types';
import type { EngineParams } from './engine';

export const PARAMS: Record<Difficulty, EngineParams> = {
  easy: { depth: 1, fourPlies: 0, randomRate: 0.25, timeMs: 1500 },
  medium: { depth: 2, fourPlies: 0, randomRate: 0, timeMs: 1500 },
  hard: { depth: 4, fourPlies: 8, randomRate: 0, timeMs: 1500 },
};
