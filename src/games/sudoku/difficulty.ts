// Chỉ dùng `import type`: scripts/sudoku.mjs chạy thẳng file này bằng Node.
import type { Difficulty } from '../../core/types';
import type { Grade } from './solver';

export const LEVELS: Record<Difficulty, { givens: number; grade: Grade }> = {
  easy: { givens: 40, grade: 1 }, medium: { givens: 32, grade: 3 }, hard: { givens: 26, grade: 4 },
};
