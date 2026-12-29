export type SwipeDirection = 'left' | 'right' | 'up' | 'down';

// Báo ngay khi đi quá 24 px, một lần mỗi lần chạm. Trả về hàm gỡ.
export function onSwipe(el: HTMLElement, cb: (dir: SwipeDirection) => void): () => void {
  let start: { id: number; x: number; y: number } | null = null;
  const down = (e: PointerEvent) => {
    // Ngón chính mới thì ghi đè, phòng khi lần trước mất pointerup.
    if (start && !e.isPrimary) return;
    start = { id: e.pointerId, x: e.clientX, y: e.clientY };
  };
  const move = (e: PointerEvent) => {
    if (e.pointerId !== start?.id) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) <= 24) return;
    start = null;
    cb(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
  };
  const end = (e: PointerEvent) => {
    if (e.pointerId === start?.id) start = null;
  };
  const events = [
    ['pointerdown', down],
    ['pointermove', move],
    ['pointerup', end],
    ['pointercancel', end],
    ['pointerleave', end], // chuột kéo ra ngoài el rồi mới nhả
  ] as const;
  for (const [type, fn] of events) el.addEventListener(type, fn);
  return () => {
    for (const [type, fn] of events) el.removeEventListener(type, fn);
  };
}
