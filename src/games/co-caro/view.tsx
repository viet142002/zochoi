import type { VNode } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import type { Messages } from '../../i18n';
import { useGridFocus } from '../_shared/useGridFocus';
import { isMachineTurn, SIZE, VIEW, viewport, winLine } from './logic';
import type { vi } from './vi';
import './style.css';

export interface CaroViewProps {
  moves: readonly number[];
  t: Messages<typeof vi>;
  paused: boolean;
  finished: boolean;
  onPlace(cell: number): boolean; // false: không đặt được lúc này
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

export function CaroView({ moves, t, paused, finished, onPlace }: CaroViewProps): VNode {
  const [off, n] = viewport(moves);
  const last = moves.at(-1);
  const start = last ?? (SIZE / 2 - 1) * (SIZE + 1);
  const grid = useGridFocus({
    rows: n, cols: n, paused,
    initial: { row: Math.floor(start / SIZE) - off, col: (start % SIZE) - off },
  });
  const scroller = useRef<HTMLDivElement>(null);
  const shown = useRef<number | undefined>(undefined);
  const down = useRef<[number, number] | undefined>(undefined);
  const stones = new Map(moves.map((cell, i) => [cell, i % 2 === 0]));
  const win = new Set(winLine(moves));

  useLayoutEffect(() => {
    const view = scroller.current!;
    const grown = shown.current === undefined ? 0 : shown.current - off; // số hàng cột chèn trước
    if (shown.current === undefined) {
      view.scrollLeft = (view.scrollWidth - view.clientWidth) / 2;
      view.scrollTop = (view.scrollHeight - view.clientHeight) / 2;
    } else if (grown > 0) {
      // Hàng cột mới chèn phía trên và trái: giữ nguyên chỗ đang xem và ô đang chọn.
      view.scrollLeft += (grown * view.clientWidth) / VIEW;
      view.scrollTop += (grown * view.clientHeight) / VIEW;
      grid.setActive(grid.active.row + grown, grid.active.col + grown);
    }
    shown.current = off;
    view.querySelector(`[data-cell="${last}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [moves.length]);

  function onClick(e: MouseEvent) {
    const cell = cellOf(e);
    // Không có hoàn tác: chạm bị trượt (định kéo bàn) thì không đặt quân.
    const slid = e.detail && down.current && Math.hypot(e.clientX - down.current[0], e.clientY - down.current[1]) > 10;
    if (cell === null || slid || paused || finished || stones.has(cell)) return;
    grid.setActive(Math.floor(cell / SIZE) - off, (cell % SIZE) - off);
    onPlace(cell);
  }

  function onKeyDown(e: KeyboardEvent) {
    grid.gridProps.onKeyDown(e);
    if (e.ctrlKey || e.altKey || e.metaKey || e.key !== 'Enter') return;
    e.preventDefault();
    // Lấy ô từ sự kiện: grid.active có thể còn là giá trị của lần vẽ trước.
    const cell = cellOf(e);
    if (!e.repeat && cell !== null) onPlace(cell);
  }

  return (
    <div class="co-caro-root">
      <div class="co-caro-view" ref={scroller}>
        <div
          class="co-caro-board" style={{ '--n': n }} aria-label={t.board(n)} {...grid.gridProps}
          onPointerDown={(e) => { down.current = [e.clientX, e.clientY]; }} onClick={onClick} onKeyDown={onKeyDown}
        >
          {Array.from({ length: n }, (_, row) => (
            <div class="co-caro-row" role="row" key={row + off}>
              {Array.from({ length: n }, (_, col) => {
                const cell = (row + off) * SIZE + col + off;
                const x = stones.get(cell);
                const what = x === undefined ? t.empty : x ? t.mine : t.theirs;
                const label = t.cell(row + 1, col + 1, what);
                const cls = [
                  'co-caro-cell',
                  x !== undefined && (x ? 'co-caro-x' : 'co-caro-o'),
                  cell === last && 'co-caro-last',
                  win.has(cell) && 'co-caro-win',
                ];
                return (
                  <div
                    class={cls.filter(Boolean).join(' ')} key={col + off} {...grid.cellProps(row, col)}
                    data-cell={cell} aria-label={cell === last ? `${label}, ${t.lastMove}` : label}
                  >
                    {x !== undefined && <Stone x={x} />}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <p class="co-caro-status">{finished ? '' : isMachineTurn(moves) ? t.thinking : t.yourTurn}</p>
    </div>
  );
}
