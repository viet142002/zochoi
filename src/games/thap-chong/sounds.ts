import { tone } from '../../core/tone';

export const SOUNDS: Record<'place' | 'perfect' | 'lose', string> = {
  place: tone(440, 90),
  perfect: tone(880, 160),
  lose: tone(300, 350),
};
