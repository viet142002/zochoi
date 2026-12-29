import { h, render } from 'preact';
import { createRng } from '../../core/rng';
import { onSwipe, type SwipeDirection } from '../../core/swipe';
import type { GameModule } from '../../core/types';
import { formatNumber } from '../../i18n';
import { CONFIG } from './difficulty';
import { en } from './en';
import { hasMoves, move, newGame, parseState, undo } from './logic';
import { SOUNDS } from './sounds';
import { advanceTiles, tilesFrom } from './tiles';
import { GameView } from './view';
import { vi } from './vi';

const KEYS = new Map<string, SwipeDirection>([
  ['ArrowLeft', 'left'], ['ArrowUp', 'up'], ['ArrowRight', 'right'], ['ArrowDown', 'down'],
]);

export const gameModule: GameModule = {
  async mount(el, ctx) {
    const t = { vi, en }[ctx.locale];
    const config = CONFIG[ctx.difficulty];
    const { size } = config;
    let state = ctx.savedState === undefined
      ? newGame(config, createRng(ctx.seed))
      : parseState(ctx.savedState, config);
    let tiles = tilesFrom(state.cells);
    let touched = ctx.savedState !== undefined; // ván dở phải còn được lưu và ghi điểm
    let running = false;
    let over = false;

    const draw = () => render(
      h(GameView, {
        t, locale: ctx.locale, difficulty: ctx.difficulty, size, state, tiles, onMove: play, onUndo: back,
      }),
      el,
    );

    function play(dir: SwipeDirection) {
      if (!running || over) return;
      const result = move(state, size, dir);
      if (!result) return ctx.announce(t.noMove);
      const { gained, merged, spawned, goalNow } = result;
      state = result.state;
      tiles = advanceTiles(tiles, result);
      touched = true;
      draw();
      if (gained) ctx.onScore(state.score);
      if (!hasMoves(state.cells, size)) {
        over = true;
        ctx.onEnd({ value: state.score, outcome: 'ended' });
      } else {
        ctx.onSave();
        ctx.announce([
          ...(gained ? [t.gained(formatNumber(gained, ctx.locale))] : []),
          t.spawned(spawned.value, Math.floor(spawned.index / size) + 1, (spawned.index % size) + 1),
          ...(goalNow ? [t.goal] : []),
        ].join(' '));
      }
      if (goalNow) {
        ctx.audio.play('goal');
        ctx.vibrate(40);
      } else if (merged.length) {
        ctx.audio.play('merge');
        ctx.vibrate(10);
      }
    }

    function back() {
      if (!running || over) return;
      const previous = undo(state);
      if (!previous) return;
      const changed = previous.score !== state.score;
      state = previous;
      tiles = tilesFrom(state.cells);
      draw();
      if (changed) ctx.onScore(state.score);
      ctx.onSave();
      ctx.announce(t.undone);
    }

    const onKey = (e: KeyboardEvent) => {
      const dir = KEYS.get(e.key);
      if (!dir || e.altKey || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      if (!e.repeat) play(dir);
    };

    draw();
    void ctx.audio.load(SOUNDS);
    el.addEventListener('keydown', onKey);
    const offSwipe = onSwipe(el, play);

    return {
      getState: () => (touched ? state : null),
      pause: () => {
        running = false;
      },
      resume: () => {
        running = true;
      },
      destroy: () => {
        el.removeEventListener('keydown', onKey);
        offSwipe();
        render(null, el);
      },
    };
  },
};
