import { expect, test } from 'vitest';
import { createRng } from './rng';

test('mulberry32 cho dãy cố định theo hạt giống', () => {
  const r = createRng(1);
  expect([r.next(), r.next(), r.next()]).toEqual([0.6270739405881613, 0.002735721180215478, 0.5274470399599522]);
});

test('khôi phục từ state chạy tiếp đúng chỗ', () => {
  const a = createRng(7);
  a.next();
  const b = createRng(a.state());
  expect(b.next()).toBe(a.next());
});

test('int nằm trong [0, n)', () => {
  const r = createRng(3);
  for (let i = 0; i < 1000; i++) {
    const n = r.int(6);
    expect(Number.isInteger(n) && n >= 0 && n < 6).toBe(true);
  }
});
