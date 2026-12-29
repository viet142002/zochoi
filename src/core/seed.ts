export function newSeed(): number {
  // Chỉ bản test nhận ?seed=, để Playwright chơi được ván cố định.
  if (import.meta.env.MODE === 'test') {
    const seed = new URLSearchParams(location.search).get('seed');
    if (seed) return Number(seed) >>> 0;
  }
  return crypto.getRandomValues(new Uint32Array(1))[0]!;
}
