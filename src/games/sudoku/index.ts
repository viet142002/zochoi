import { h, render } from 'preact';
import { createClock } from '../../core/clock';
import { createRng } from '../../core/rng';
import type { GameModule } from '../../core/types';
import { en } from './en';
import { applyMove, emptyCount, isSolved, markPlayed, newState, parseState, pickPuzzle, playedOf, type Move } from './logic';
import puzzles from './puzzles.json';
import { vi } from './vi';
import { cellLabel, SudokuView } from './view';

export const gameModule: GameModule = {
  async mount(el, ctx) {
    const t = { vi, en }[ctx.locale];
    const list = puzzles[ctx.difficulty];
    // Ván dở hỏng thì ném ở đây, trước khi thêm gì vào el.
    let state = ctx.savedState === undefined ? undefined : parseState(ctx.savedState);
    let touched = state !== undefined; // ván mới chưa tính là đã chơi trước nước đầu tiên
    let index = -1;
    if (!state) {
      const rng = createRng(ctx.seed);
      index = pickPuzzle(playedOf(ctx.gameData.get(), ctx.difficulty, list.length), list.length, rng);
      state = newState(list[index]!, rng.state());
    }
    let current = state;
    const clock = createClock(current.elapsedMs);
    const elapsed = () => Math.floor(clock.elapsedMs());
    let phase: 'paused' | 'running' | 'ended' = 'paused';
    let tick: ReturnType<typeof setInterval> | undefined;

    function stop() {
      clock.stop();
      clearInterval(tick);
      tick = undefined;
    }

    function onMove(move: Move) {
      if (phase !== 'running') return;
      const next = applyMove(current, move);
      if (next === current) return;
      if (!touched) {
        touched = true;
        ctx.gameData.set(markPlayed(ctx.gameData.get(), ctx.difficulty, index, list.length));
      }
      const cell = move.type === 'undo' ? current.history.at(-1)![0] : move.cell;
      current = next;
      const won = isSolved(current.values);
      if (won) {
        stop();
        phase = 'ended';
      }
      draw();
      ctx.vibrate(10);
      const label = cellLabel(t, current, cell);
      // Đầy mà chưa thắng là còn số trùng: nói luôn, để không tưởng game bị treo.
      ctx.announce(!won && !emptyCount(current.values) ? `${label}. ${t.fullWithDuplicates}` : label);
      if (!won) return ctx.onSave();
      ctx.onScore(elapsed());
      ctx.onEnd({ value: elapsed(), outcome: 'won' });
    }

    function draw() {
      render(
        h(SudokuView, { state: current, phase, t, locale: ctx.locale, difficulty: ctx.difficulty, onMove, announce: ctx.announce }),
        el,
      );
    }

    draw();

    return {
      getState: () => (touched ? { ...current, elapsedMs: elapsed() } : null),
      pause: () => {
        if (phase !== 'running') return;
        phase = 'paused';
        stop();
        draw();
      },
      resume: () => {
        if (phase !== 'paused') return;
        phase = 'running';
        clock.start();
        tick = setInterval(() => ctx.onScore(elapsed()), 250);
        draw();
      },
      destroy: () => {
        phase = 'paused';
        stop();
        render(null, el);
      },
    };
  },
};
