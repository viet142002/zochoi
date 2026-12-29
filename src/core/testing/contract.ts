import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { DIFFICULTIES, type GameDefinition } from '../types';
import { fakeContext } from './fake-ctx';

export function checkGameContract(def: GameDefinition, options: { mount?: boolean } = {}): void {
  describe(def.id, () => {
    const frames = new Set<number>();
    let nextFrame = 0;
    beforeEach(() => {
      frames.clear();
      vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
        const id = ++nextFrame;
        frames.add(id);
        setTimeout(() => {
          if (frames.delete(id)) cb(performance.now());
        }, 16);
        return id;
      });
      vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
    });
    afterEach(() => {
      vi.unstubAllGlobals();
      document.body.replaceChildren();
    });

    test('loadHelp() đủ hai ngôn ngữ', async () => {
      const help = await def.loadHelp();
      for (const locale of ['vi', 'en'] as const) {
        const h = help[locale];
        expect(h.goal.trim()).not.toBe('');
        expect(h.tip.trim()).not.toBe('');
        expect(h.touch.length).toBeGreaterThan(0);
        expect(h.keyboard.length).toBeGreaterThan(0);
      }
    });

    if (options.mount === false) return;

    test.each(DIFFICULTIES)('vòng đời ở mức %s', async (difficulty) => {
      const module = await def.load();
      const el = document.body.appendChild(document.createElement('div'));
      const ctx = fakeContext({ difficulty });
      const game = await module.mount(el, ctx);
      expect(ctx.onScore).not.toHaveBeenCalled();
      expect(ctx.onSave).not.toHaveBeenCalled();
      expect(ctx.onEnd).not.toHaveBeenCalled();
      expect(frames.size).toBe(0); // quy tắc 1: chưa chạy vòng lặp trước resume()

      const roundTrips = () => {
        const state = game.getState();
        expect(JSON.parse(JSON.stringify(state))).toEqual(state);
      };
      roundTrips();
      game.resume();
      game.resume();
      roundTrips();
      game.pause();
      game.pause();
      expect(frames.size).toBe(0);
      game.resume();
      game.destroy();
      expect(el.childNodes).toHaveLength(0);
      expect(frames.size).toBe(0);
    });
  });
}
