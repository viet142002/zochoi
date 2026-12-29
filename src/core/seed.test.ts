import { afterEach, expect, test } from 'vitest';
import { newSeed } from './seed';

afterEach(() => history.replaceState(null, '', location.pathname));

test('bản test lấy hạt giống từ ?seed=', () => {
  history.replaceState(null, '', '?seed=42');
  expect(newSeed()).toBe(42);
});

test('không có ?seed= thì là số nguyên 32 bit không dấu', () => {
  const s = newSeed();
  expect(Number.isInteger(s) && s >= 0 && s <= 0xffffffff).toBe(true);
});
