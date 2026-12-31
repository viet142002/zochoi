import type { Difficulty } from '../../core/types';

export interface Level { size: number; holes: number; minPath: number; maxPath: number }

export const LEVELS: Record<Difficulty, Level> = {
  easy: { size: 7, holes: 0, minPath: 17, maxPath: 25 },
  medium: { size: 11, holes: 4, minPath: 41, maxPath: 57 },
  hard: { size: 15, holes: 10, minPath: 73, maxPath: 105 },
};

// Đơn vị là ô.
export const BALL_R = 0.25, WALL_T = 0.12, HOLE_R = 0.3, GOAL_R = 0.3;
export const ACCEL = 9, DRAG = 1.5, BOUNCE = 0.3, STEP = 1 / 120, FALL_S = 0.5, HIT_SPEED = 1.2;
