import { vi } from 'vitest';
import type { GameContext } from '../types';

export function fakeContext(over: Partial<GameContext> = {}): GameContext {
  let data: unknown;
  return {
    locale: 'vi',
    difficulty: 'medium',
    seed: 1,
    settings: { locale: 'vi', theme: 'system', sound: true, vibration: true, quality3d: 'auto' },
    reducedMotion: false,
    audio: { load: vi.fn(async () => {}), play: vi.fn() },
    vibrate: vi.fn(),
    announce: vi.fn(),
    gameData: {
      get: vi.fn(() => data),
      set: vi.fn((value: unknown) => {
        data = value;
      }),
    },
    onScore: vi.fn(),
    onSave: vi.fn(),
    onEnd: vi.fn(),
    onError: vi.fn(),
    ...over,
  };
}
