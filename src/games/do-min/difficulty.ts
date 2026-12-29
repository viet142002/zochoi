import type { Difficulty } from '../../core/types';
import type { BoardSize } from './logic';

export const SIZES: Record<Difficulty, BoardSize> = {
  easy: { cols: 8, rows: 10, mineCount: 10 },
  medium: { cols: 10, rows: 16, mineCount: 25 },
  hard: { cols: 12, rows: 22, mineCount: 50 },
};
