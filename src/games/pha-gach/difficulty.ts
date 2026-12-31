import type { Difficulty } from '../../core/types';

export interface Params { lives: number; speed: number; paddleW: number } // mạng, đơn vị/giây, đơn vị

export const PARAMS: Record<Difficulty, Params> = {
  easy: { lives: 5, speed: 220, paddleW: 96 },
  medium: { lives: 3, speed: 280, paddleW: 76 },
  hard: { lives: 2, speed: 340, paddleW: 60 },
};
