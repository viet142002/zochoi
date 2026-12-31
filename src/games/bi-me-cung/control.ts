import type { Vec } from './logic';

const DEAD_PX = 8;
const FULL_PX = 80;
const KEYS: Record<string, readonly [number, number]> = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
};

interface Finger { x0: number; y0: number; x: number; y: number }

export function createControl(el: HTMLElement): { input(): Vec | null; clear(): void; destroy(): void } {
  const keys = new Set<string>();
  const fingers = new Map<number, Finger>();
  // Ngón cầm cần là ngón đầu tiên ra khỏi vùng chết, nên ngón tì yên không chiếm quyền.
  // shortcut: ngón tì trượt quá 8 px thì vẫn chiếm cần tới khi nhấc; nâng ngưỡng nếu máy thật hay gặp.
  let stick: number | null = null;

  const listeners = {
    pointerdown(e: PointerEvent) {
      if ((e.target as Element).closest('button')) return;
      fingers.set(e.pointerId, { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY });
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        // con trỏ đã nhả: vẫn nhận sự kiện trong el
      }
    },
    pointermove(e: PointerEvent) {
      const f = fingers.get(e.pointerId);
      if (!f) return;
      f.x = e.clientX;
      f.y = e.clientY;
      if (stick === null && Math.hypot(f.x - f.x0, f.y - f.y0) > DEAD_PX) stick = e.pointerId;
    },
    pointerup: release,
    pointercancel: release,
    keydown(e: KeyboardEvent) {
      if (!KEYS[e.key] || e.ctrlKey || e.altKey || e.metaKey) return;
      e.preventDefault();
      if (!e.repeat) keys.add(e.key);
    },
    keyup(e: KeyboardEvent) {
      keys.delete(e.key);
    },
    focusout(e: FocusEvent) {
      if (!el.contains(e.relatedTarget as Node | null)) clear();
    },
  } as unknown as Record<string, EventListener>;

  function release(e: PointerEvent) {
    fingers.delete(e.pointerId);
    if (stick === e.pointerId) stick = null;
  }
  function clear() {
    keys.clear();
    fingers.clear();
    stick = null;
  }

  for (const [type, fn] of Object.entries(listeners)) el.addEventListener(type, fn);

  return {
    input() {
      if (keys.size) {
        let x = 0, y = 0;
        for (const k of keys) {
          x += KEYS[k]![0];
          y += KEYS[k]![1];
        }
        const len = Math.hypot(x, y) || 1;
        return { x: x / len, y: y / len };
      }
      if (!fingers.size) return null;
      const f = stick === null ? undefined : fingers.get(stick);
      const len = f ? Math.hypot(f.x - f.x0, f.y - f.y0) : 0;
      if (!f || len <= DEAD_PX) return { x: 0, y: 0 };
      const k = Math.min(1, (len - DEAD_PX) / (FULL_PX - DEAD_PX)) / len;
      return { x: (f.x - f.x0) * k, y: (f.y - f.y0) * k };
    },
    clear,
    destroy() {
      for (const [type, fn] of Object.entries(listeners)) el.removeEventListener(type, fn);
      clear();
    },
  };
}
