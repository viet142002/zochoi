import { tone } from '../../core/tone';

export const SOUNDS: Record<'wall' | 'paddle' | 'brick' | 'lost' | 'board', string> = {
  wall: tone(320, 40),
  paddle: tone(440, 60),
  brick: tone(660, 60),
  lost: tone(300, 250),
  board: tone(880, 200),
};
