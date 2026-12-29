export interface Loop {
  start(): void;
  stop(): void;
}

export function createLoop(frame: (dt: number) => void): Loop {
  let id: number | null = null;
  let last: number | null = null;
  const tick = (t: number) => {
    id = requestAnimationFrame(tick); // đặt trước frame() để stop() trong frame hủy được
    const prev = last;
    last = t;
    if (prev !== null) frame(Math.min((t - prev) / 1000, 0.1));
  };
  return {
    start() {
      if (id !== null) return;
      last = null;
      id = requestAnimationFrame(tick);
    },
    stop() {
      if (id !== null) cancelAnimationFrame(id);
      id = null;
    },
  };
}
