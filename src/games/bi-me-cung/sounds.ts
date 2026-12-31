import { tone } from '../../core/tone';

export const SOUNDS: Record<'hit' | 'fall' | 'win', string> = {
  hit: tone(400, 40),
  fall: tone(300, 350),
  win: tone(880, 300),
};
