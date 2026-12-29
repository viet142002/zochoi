import { createRng } from '../../core/rng';
import type { GameModule } from '../../core/types';
import { en } from './en';
import { vi } from './vi';

interface State {
  count: number;
  rng: number;
}

function restore(saved: unknown): State {
  const s = saved as Partial<State> | null;
  if (!Number.isInteger(s?.count) || !Number.isInteger(s?.rng)) throw new Error('mau: ván dở hỏng');
  return { count: s!.count!, rng: s!.rng! };
}

export const gameModule: GameModule = {
  async mount(el, ctx) {
    const t = { vi, en }[ctx.locale];
    let { count, rng: rngState } =
      ctx.savedState === undefined ? { count: 0, rng: ctx.seed } : restore(ctx.savedState);
    const rng = createRng(rngState);
    let running = false;

    const add = () => {
      if (!running) return;
      count++;
      rng.next();
      ctx.onScore(count);
      ctx.onSave();
    };

    const root = document.createElement('div');
    const button = (label: string, cls: string, onClick: () => void) => {
      const b = root.appendChild(document.createElement('button'));
      b.type = 'button';
      b.className = `btn ${cls}`;
      b.textContent = label;
      b.addEventListener('click', onClick);
      return b;
    };
    button(t.add, 'btn-primary', add).dataset.autofocus = '';
    button(t.end, 'btn-secondary', () => {
      if (running) ctx.onEnd({ value: count, outcome: 'ended' });
    });
    button(t.fail, 'btn-secondary', () => {
      if (running) ctx.onError(new Error('mau: lỗi thử'));
    });
    const seed = root.appendChild(document.createElement('p'));
    seed.dataset.testid = 'mau-seed';
    seed.textContent = t.seed(ctx.seed);

    const onKey = (e: KeyboardEvent) => {
      // Trên nút thì phím cách bấm chính nút đó.
      if (e.key !== ' ' || e.target instanceof HTMLButtonElement) return;
      e.preventDefault();
      add();
    };
    el.addEventListener('keydown', onKey);
    el.append(root);

    return {
      getState: () => (count === 0 ? null : { count, rng: rng.state() }),
      pause: () => {
        running = false;
      },
      resume: () => {
        running = true;
      },
      destroy: () => {
        el.removeEventListener('keydown', onKey);
        root.remove();
      },
    };
  },
};
