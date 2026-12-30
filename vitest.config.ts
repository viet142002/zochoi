import { defineConfig } from 'vitest/config';

// Tách khỏi vite.config.ts để test không chạy plugin PWA.
export default defineConfig({
  oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } },
  test: { environment: 'happy-dom', include: ['src/**/*.test.{ts,tsx}'], testTimeout: 15_000 },
});
