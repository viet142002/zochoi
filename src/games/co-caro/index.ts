import { h, render } from 'preact';
import type { GameModule } from '../../core/types';
import { PARAMS } from './difficulty';
import { en } from './en';
import { isMachineTurn, migrateState, outcomeOf, parseState, playMove, rowCol, type CaroState } from './logic';
import { createMachine } from './machine';
import { vi } from './vi';
import { CaroView } from './view';

export const gameModule: GameModule = {
  migrateSave: (state) => migrateState(state),
  async mount(el, ctx) {
    const t = { vi, en }[ctx.locale];
    // Ván dở hỏng thì ném ở đây, trước khi thêm gì vào el.
    const restored = ctx.savedState === undefined ? { moves: [], rng: ctx.seed } : parseState(ctx.savedState);
    if (!restored) throw new Error('co-caro: ván dở không hợp lệ');
    let state: CaroState = restored;
    let paused = true;
    const finished = () => outcomeOf(state.moves) !== null;

    const machine = createMachine({
      onReply({ cell, rng }) {
        const next = playMove(state, cell);
        if (!next) {
          ctx.onError(new Error(`co-caro: máy trả nước không hợp lệ ${cell}`));
          return;
        }
        advance({ ...next, rng });
        // Sau advance: máy thắng thì khung đã ngừng đọc, không báo nhầm “Đến lượt bạn”.
        ctx.announce(t.machineMoved(...rowCol(cell, state.moves)));
      },
      onError: (error) => ctx.onError(error),
    });

    function ask() {
      if (!paused && !finished() && isMachineTurn(state.moves))
        machine.ask({ moves: state.moves, params: PARAMS[ctx.difficulty], rng: state.rng });
    }

    function advance(next: CaroState) {
      state = next;
      draw();
      const outcome = outcomeOf(state.moves);
      if (outcome) return ctx.onEnd({ value: 0, outcome });
      ctx.onSave();
      ask();
    }

    function onPlace(cell: number): boolean {
      if (paused || finished() || isMachineTurn(state.moves)) return false;
      const next = playMove(state, cell);
      if (!next) return false;
      ctx.vibrate(10);
      advance(next);
      return true;
    }

    function draw() {
      render(
        h(CaroView, {
          moves: state.moves, t, paused, finished: finished(), onPlace,
        }),
        el,
      );
    }

    draw();

    return {
      getState: () => (state.moves.length ? state : null),
      pause: () => {
        paused = true;
        machine.stop();
        draw();
      },
      resume: () => {
        paused = false;
        draw();
        ask();
      },
      destroy: () => {
        paused = true;
        machine.stop();
        render(null, el);
      },
    };
  },
};
