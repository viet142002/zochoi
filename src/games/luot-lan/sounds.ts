import { tone } from '../../core/tone';

export const SOUNDS: Record<'jump' | 'crash', string> = {
  jump: tone(660, 80),
  crash: tone(300, 300),
};
