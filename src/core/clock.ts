export interface PlayClock {
  start(): void;
  stop(): void;
  elapsedMs(): number;
}

export function createClock(initialMs = 0, now: () => number = () => performance.now()): PlayClock {
  let total = initialMs;
  let since: number | null = null;
  return {
    start() {
      since ??= now();
    },
    stop() {
      if (since !== null) total += now() - since;
      since = null;
    },
    elapsedMs: () => total + (since === null ? 0 : now() - since),
  };
}
