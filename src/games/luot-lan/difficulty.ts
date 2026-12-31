import type { Difficulty } from '../../core/types';

export interface Params { startSpeed: number; endSpeed: number; spacing: number } // m/giây, m/giây, m

export const PARAMS: Record<Difficulty, Params> = {
  easy: { startSpeed: 10, endSpeed: 20, spacing: 24 },
  medium: { startSpeed: 14, endSpeed: 28, spacing: 22 },
  hard: { startSpeed: 18, endSpeed: 36, spacing: 20 },
};

export const RAMP_M = 1500;
