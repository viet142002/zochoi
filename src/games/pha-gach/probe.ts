// Đo khung hình trên máy thật (mở bằng ?fps=1); bản chính không có.
export interface Frame { dt: number; workMs: number } // giây, mili giây

const WINDOW_S = 60;

export function summarize(frames: Frame[]): { fps: number; slowPct: number; workP95: number } {
  const seconds = frames.reduce((sum, f) => sum + f.dt, 0);
  const work = frames.map((f) => f.workMs).sort((a, b) => a - b);
  return {
    fps: frames.length / seconds,
    slowPct: (100 * frames.filter((f) => f.dt > 0.025).length) / frames.length,
    workP95: work[Math.ceil(0.95 * work.length) - 1]!,
  };
}

export function createProbe(root: HTMLElement): { frame(dt: number, workMs: number): void } {
  const line = root.appendChild(document.createElement('p'));
  line.setAttribute('data-pha-gach-probe', '');
  line.style.cssText = 'position:absolute;bottom:0;left:0;margin:0;padding:2px 8px;font-size:12px;'
    + 'background:var(--card);pointer-events:none';
  const frames: Frame[] = [];
  let seconds = 0;
  let since = 0;
  return {
    frame(dt, workMs) {
      frames.push({ dt, workMs });
      seconds += dt;
      while (seconds - frames[0]!.dt >= WINDOW_S) seconds -= frames.shift()!.dt;
      since += dt;
      if (since < 1) return;
      since = 0;
      const r = summarize(frames);
      line.textContent = `${r.fps.toFixed(1)} fps · >25 ms ${r.slowPct.toFixed(2)}% · p95 ${r.workP95.toFixed(1)} ms · ${Math.round(seconds)} s`;
    },
  };
}
