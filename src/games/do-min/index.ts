import { h, render } from 'preact';
import { createClock } from '../../core/clock';
import { createRng } from '../../core/rng';
import type { GameModule } from '../../core/types';
import { SIZES } from './difficulty';
import { en } from './en';
import { cellView, createBoard, fromSave, minesLeft, openCell, toggleFlag, toSave } from './logic';
import { View, type TapMode } from './view';
import { vi } from './vi';

const LONG_PRESS_MS = 400;
const SLOP_PX = 10;
const CLICK_WAIT_MS = 350; // click của một lần chạm đến ngay sau pointerup

const cellOf = (e: Event): number | null => {
  const cell = (e.target as Element).closest('[data-cell]');
  return cell ? Number(cell.getAttribute('data-cell')) : null;
};

export const gameModule: GameModule = {
  async mount(el, ctx) {
    const t = { vi, en }[ctx.locale];
    // Ván dở hỏng thì ném ở đây, trước khi thêm gì vào el.
    const saved = ctx.savedState === undefined ? undefined : fromSave(ctx.savedState);
    const rng = createRng(saved ? saved.rng : ctx.seed);
    const clock = createClock(saved?.elapsedMs);
    const hint = matchMedia('(pointer: coarse)').matches ? t.hintTouch : t.hintMouse;
    let board = saved?.board ?? createBoard(SIZES[ctx.difficulty]);
    let active = saved?.active ?? 0;
    let mode: TapMode = 'open';
    let running = false;
    let second = Math.floor(clock.elapsedMs() / 1000);
    let tick: ReturnType<typeof setInterval> | undefined;
    let press: ReturnType<typeof setTimeout> | undefined;
    let start = { x: 0, y: 0 };
    let skipClick = false;
    let expiry: ReturnType<typeof setTimeout> | undefined;

    const elapsed = () => Math.floor(clock.elapsedMs());

    function syncClock() {
      if (running && board.phase === 'playing') {
        clock.start();
        tick ??= setInterval(() => {
          const value = elapsed();
          if (Math.floor(value / 1000) === second) return;
          second = Math.floor(value / 1000);
          ctx.onScore(value);
        }, 250);
      } else {
        clock.stop();
        clearInterval(tick);
        tick = undefined;
      }
    }

    function cancelPress() {
      clearTimeout(press);
      press = undefined;
    }

    // Không có click đi kèm thì bỏ dấu, để không nuốt lần kích hoạt sau (trình đọc màn hình chỉ bắn click).
    function release(e: PointerEvent) {
      cancelPress();
      if (e.isPrimary && skipClick) expiry = setTimeout(() => (skipClick = false), CLICK_WAIT_MS);
    }

    // Ngón thứ hai ở bất cứ đâu trong game: ngón đầu không được mở ô hay cắm cờ.
    function onOtherPointer(e: PointerEvent) {
      if (e.isPrimary) return;
      cancelPress();
      skipClick = true;
    }

    /** Một nước mở hoặc cắm cờ; false khi không có gì đổi. */
    function act(index: number, how: TapMode): boolean {
      if (!running) return false;
      const before = board;
      board = how === 'open' ? openCell(board, index, rng) : toggleFlag(board, index);
      if (board === before) return false;
      active = index;
      syncClock();
      draw();
      if (board.phase === 'won' || board.phase === 'lost') {
        const value = elapsed();
        ctx.onScore(value);
        ctx.onEnd({ value, outcome: board.phase });
        return true;
      }
      const label = t.cell(Math.floor(index / board.cols), index % board.cols, cellView(board, index));
      const opened = () => board.open.filter((open, i) => open && !before.open[i]).length;
      ctx.announce(how === 'open' ? t.opened(opened(), label) : `${label}. ${t.minesLeft(minesLeft(board))}`);
      ctx.onSave();
      return true;
    }

    function onCellKey(e: KeyboardEvent) {
      const flag = e.key === 'f' || e.key === 'F' || e.code === 'KeyF'; // code: bộ gõ tiếng Việt đổi key
      if ((!flag && e.key !== 'Enter') || e.ctrlKey || e.altKey || e.metaKey) return;
      const index = cellOf(e);
      if (index === null) return;
      e.preventDefault();
      if (!e.repeat) act(index, flag ? 'flag' : 'open');
    }

    const pointer = {
      onPointerDown(e: PointerEvent) {
        cancelPress();
        clearTimeout(expiry);
        skipClick = false;
        const index = cellOf(e);
        if (!e.isPrimary || index === null) return; // ngón thứ hai do onOtherPointer lo
        if (e.button === 2) {
          act(index, 'flag');
        } else if (e.pointerType !== 'mouse' && running) {
          start = { x: e.clientX, y: e.clientY };
          press = setTimeout(() => {
            skipClick = true;
            if (act(index, 'flag')) ctx.vibrate(15);
          }, LONG_PRESS_MS);
        }
      },
      onPointerMove(e: PointerEvent) {
        if (press === undefined || Math.hypot(e.clientX - start.x, e.clientY - start.y) <= SLOP_PX) return;
        cancelPress();
        skipClick = true; // không cuộn được thì trình duyệt vẫn bắn click
      },
      onPointerUp: release,
      onPointerCancel: release,
      onClick(e: MouseEvent) {
        const index = cellOf(e);
        if (!skipClick && index !== null) act(index, mode);
        skipClick = false;
      },
      // Chuột phải đã xử lý ở pointerdown; Android cũng bắn contextmenu khi chạm giữ.
      onContextMenu: (e: MouseEvent) => e.preventDefault(),
    };

    function draw() {
      render(
        h(View, {
          board, t, locale: ctx.locale, difficulty: ctx.difficulty, mode, paused: !running, hint,
          initialActive: active,
          onActive: (index: number) => {
            active = index;
          },
          onMode: (next: TapMode) => {
            mode = next;
            draw();
          },
          onCellKey,
          onOtherPointer,
          pointer,
        }),
        el,
      );
    }

    draw();

    return {
      getState: () => (board.phase === 'ready' ? null : toSave(board, { active, elapsedMs: elapsed(), rng: rng.state() })),
      pause: () => {
        running = false;
        cancelPress();
        syncClock();
        draw();
      },
      resume: () => {
        running = true;
        syncClock();
        draw();
      },
      destroy: () => {
        running = false;
        cancelPress();
        clearTimeout(expiry);
        syncClock();
        render(null, el);
      },
    };
  },
};
