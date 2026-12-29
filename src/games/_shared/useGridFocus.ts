import { useRef, useState } from 'preact/hooks';

type Position = { row: number; col: number };

const STEPS = new Map<string, readonly [number, number]>([
  ['ArrowLeft', [0, -1]], ['ArrowUp', [-1, 0]], ['ArrowRight', [0, 1]], ['ArrowDown', [1, 0]],
]);

/** Focus chạy bằng phím mũi tên trong một bàn ô. Mọi việc đồng bộ, không dùng useEffect. */
export function useGridFocus(o: { rows: number; cols: number; initial?: Position; paused?: boolean }) {
  // Ref giữ giá trị mới nhất để hai phím liền nhau không đọc ô cũ; state chỉ để vẽ lại.
  const active = useRef<Position>(o.initial ?? { row: 0, col: 0 });
  const [, redraw] = useState<Position>(active.current);
  const cells = useRef(new Map<number, HTMLElement>());

  const select = (row: number, col: number) => {
    active.current = { row, col };
    redraw(active.current);
  };

  function setActive(row: number, col: number) {
    const r = Math.max(0, Math.min(row, o.rows - 1));
    const c = Math.max(0, Math.min(col, o.cols - 1));
    const inGrid = [...cells.current.values()].includes(document.activeElement as HTMLElement);
    select(r, c);
    const el = cells.current.get(r * o.cols + c);
    if (!inGrid || !el) return;
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  return {
    active: active.current,
    setActive,
    gridProps: {
      role: 'grid' as const,
      onKeyDown(e: KeyboardEvent) {
        const step = STEPS.get(e.key);
        if (!step || e.ctrlKey || e.altKey || e.metaKey) return;
        e.preventDefault();
        if (!o.paused) setActive(active.current.row + step[0], active.current.col + step[1]);
      },
    },
    cellProps(row: number, col: number) {
      const selected = row === active.current.row && col === active.current.col;
      return {
        role: 'gridcell' as const,
        tabIndex: selected ? (0 as const) : (-1 as const),
        'data-autofocus': selected ? (true as const) : undefined,
        ref(el: HTMLElement | null) {
          if (el) cells.current.set(row * o.cols + col, el);
        },
        onFocus: () => select(row, col),
      };
    },
  };
}
