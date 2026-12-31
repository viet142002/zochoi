import { tone } from '../../core/tone';

export const SOUNDS: Record<'eat' | 'over' | 'full', string> = {
  eat: tone(660, 60),
  over: tone(300, 300),
  full: tone(880, 250),
};
