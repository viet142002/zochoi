import { tone } from '../../core/tone';

export const SOUNDS: Record<'merge' | 'goal', string> = { merge: tone(520, 80), goal: tone(880, 250) };
