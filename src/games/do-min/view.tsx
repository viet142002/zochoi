import type { VNode } from 'preact';
import { useLayoutEffect } from 'preact/hooks';
import type { Difficulty, Locale } from '../../core/types';
import type { Messages } from '../../i18n';
import { DifficultyBadge } from '../../ui/DifficultyBadge';
import { useGridFocus } from '../_shared/useGridFocus';
import { FlagIcon, MineIcon } from './icons';
import { cellView, minesLeft, type Board, type CellView } from './logic';
import type { vi } from './vi';
import './style.css';

export type TapMode = 'open' | 'flag';

const content = (view: CellView) => {
  if (view === 'flag') return <FlagIcon />;
  if (view === 'wrong-flag') return <FlagIcon wrong />;
  if (view === 'mine' || view === 'exploded') return <MineIcon />;
  return <span aria-hidden="true">{view === 'closed' || view === 0 ? '' : view}</span>;
};

export function View({ board, t, locale, difficulty, mode, paused, hint, initialActive, onActive, onMode, onCellKey, onOtherPointer, pointer }: {
  board: Board; t: Messages<typeof vi>; locale: Locale; difficulty: Difficulty; mode: TapMode; paused: boolean;
  hint: string;
  initialActive: number;
  onActive(index: number): void;
  onMode(mode: TapMode): void;
  onCellKey(e: KeyboardEvent): void;
  onOtherPointer(e: PointerEvent): void;
  pointer: {
    onPointerDown(e: PointerEvent): void; onPointerMove(e: PointerEvent): void;
    onPointerUp(e: PointerEvent): void; onPointerCancel(e: PointerEvent): void;
    onClick(e: MouseEvent): void; onContextMenu(e: MouseEvent): void;
  };
}): VNode {
  const { rows, cols } = board;
  const grid = useGridFocus({
    rows, cols, paused,
    initial: { row: Math.floor(initialActive / cols), col: initialActive % cols },
  });
  const active = grid.active.row * cols + grid.active.col;
  // useLayoutEffect: useEffect của Preact đặt lịch qua requestAnimationFrame (quy tắc 3).
  useLayoutEffect(() => onActive(active), [active]);

  return (
    <div class="do-min" onPointerDown={onOtherPointer}>
      <div class="do-min-scroll">
        <div
          class="do-min-board" aria-label={t.board} {...grid.gridProps} {...pointer}
          onKeyDown={(e) => {
            grid.gridProps.onKeyDown(e);
            onCellKey(e);
          }}
        >
          {Array.from({ length: rows }, (_, row) => (
            <div class="do-min-row" role="row" key={row}>
              {Array.from({ length: cols }, (_, col) => {
                const index = row * cols + col;
                const view = cellView(board, index);
                return (
                  <div
                    class="do-min-cell" key={col} {...grid.cellProps(row, col)}
                    data-cell={index} data-view={view} aria-label={t.cell(row, col, view)}
                  >
                    {content(view)}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      {/* Chạm nút không được kéo focus khỏi bàn: mũi tên vẫn chạy, chơi tiếp không nhảy về ô đầu. */}
      <div class="do-min-bar" onMouseDown={(e) => e.preventDefault()}>
        <div class="do-min-info">
          {board.phase === 'ready' ? (
            <p class="do-min-hint">{hint}</p>
          ) : (
            <>
              <span class="do-min-left"><FlagIcon />{t.minesLeft(minesLeft(board))}</span>
              <DifficultyBadge difficulty={difficulty} locale={locale} />
            </>
          )}
        </div>
        <div class="do-min-modes" role="group" aria-label={t.modeLabel}>
          {(['open', 'flag'] as const).map((m) => (
            <button
              type="button" key={m} class={`btn ${mode === m ? 'btn-primary' : 'btn-secondary'}`}
              aria-pressed={mode === m ? 'true' : 'false'} onClick={() => onMode(m)}
            >
              {m === 'open' ? t.modeOpen : t.modeFlag}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
