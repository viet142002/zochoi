import type { VNode } from 'preact';
import { useState } from 'preact/hooks';
import type { Messages } from '../../i18n';
import { useGridFocus } from '../_shared/useGridFocus';
import { isMachineTurn, SIZE, winLine } from './logic';
import type { vi } from './vi';
import './style.css';

export interface CaroViewProps {
  moves: readonly number[];
  t: Messages<typeof vi>;
  paused: boolean;
  finished: boolean;
  onPlace(cell: number): boolean; // false: không đặt được lúc này
  onAim(cell: number): void; // để index.ts gọi ctx.announce
}

const cellOf = (e: Event): number | null => {
  const cell = (e.target as Element).closest('[data-cell]');
  return cell ? Number(cell.getAttribute('data-cell')) : null;
};

const Stone = ({ x }: { x: boolean }) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round">
    {x ? <path d="M5 5l14 14M19 5L5 19" /> : <circle cx="12" cy="12" r="7.5" />}
  </svg>
);

export function CaroView({ moves, t, paused, finished, onPlace, onAim }: CaroViewProps): VNode {
  const last = moves.at(-1);
  const start = last ?? (SIZE * SIZE - 1) / 2;
  const grid = useGridFocus({
    rows: SIZE, cols: SIZE, paused,
    initial: { row: Math.floor(start / SIZE), col: start % SIZE },
  });
  const [picked, setAim] = useState<number | null>(null);
  const aim = picked === null || finished || moves.includes(picked) ? null : picked;
  const machineTurn = isMachineTurn(moves);
  const stones = new Map(moves.map((cell, i) => [cell, i % 2 === 0]));
  const win = new Set(winLine(moves));

  const place = (cell: number) => {
    if (onPlace(cell)) setAim(null);
  };

  function onClick(e: MouseEvent) {
    const cell = cellOf(e);
    if (cell === null || paused || finished || stones.has(cell)) return;
    if (cell === aim) return place(cell);
    grid.setActive(Math.floor(cell / SIZE), cell % SIZE);
    setAim(cell);
    onAim(cell);
  }

  function onKeyDown(e: KeyboardEvent) {
    grid.gridProps.onKeyDown(e);
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.key.startsWith('Arrow')) setAim(null);
    if (e.key !== 'Enter') return;
    e.preventDefault();
    // Lấy ô từ sự kiện: grid.active có thể còn là giá trị của lần vẽ trước.
    const cell = cellOf(e);
    if (e.repeat || cell === null) return;
    onPlace(cell);
    setAim(null);
  }

  let status = '';
  if (aim !== null) status = t.aiming(Math.floor(aim / SIZE) + 1, (aim % SIZE) + 1);
  else if (!finished) status = machineTurn ? t.thinking : t.yourTurn;

  return (
    <div class="co-caro-root">
      <div
        class={aim === null ? 'co-caro-board' : 'co-caro-board co-caro-aiming'}
        style={aim === null ? undefined : { '--r': Math.floor(aim / SIZE), '--c': aim % SIZE }}
        aria-label={t.board} {...grid.gridProps} onClick={onClick} onKeyDown={onKeyDown}
      >
        {Array.from({ length: SIZE }, (_, row) => (
          <div class="co-caro-row" role="row" key={row}>
            {Array.from({ length: SIZE }, (_, col) => {
              const cell = row * SIZE + col;
              const x = stones.get(cell);
              const what = x === undefined ? t.empty : x ? t.mine : t.theirs;
              const label = t.cell(row + 1, col + 1, what);
              const cls = [
                'co-caro-cell',
                x !== undefined && (x ? 'co-caro-x' : 'co-caro-o'),
                cell === aim && 'co-caro-aim',
                cell === last && 'co-caro-last',
                win.has(cell) && 'co-caro-win',
              ];
              return (
                <div
                  class={cls.filter(Boolean).join(' ')} key={col} {...grid.cellProps(row, col)}
                  data-cell={cell} aria-label={cell === last ? `${label}, ${t.lastMove}` : label}
                >
                  {x !== undefined && <Stone x={x} />}
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <p class="co-caro-status">{status}</p>
      {/* aria-disabled: nút disabled đang giữ focus sẽ làm mất focus và phím không còn tới game. */}
      <button
        type="button" class="btn btn-primary co-caro-place"
        aria-disabled={aim === null || machineTurn ? 'true' : 'false'}
        onClick={() => aim !== null && place(aim)}
      >
        {t.place}
      </button>
    </div>
  );
}
