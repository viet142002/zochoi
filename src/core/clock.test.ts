import { expect, test } from 'vitest';
import { createClock } from './clock';

test('đồng hồ chỉ chạy giữa start và stop', () => {
  let t = 0;
  const c = createClock(500, () => t);
  t = 100;
  expect(c.elapsedMs()).toBe(500);
  c.start();
  c.start();
  t = 300;
  expect(c.elapsedMs()).toBe(700);
  c.stop();
  t = 900;
  expect(c.elapsedMs()).toBe(700);
});
