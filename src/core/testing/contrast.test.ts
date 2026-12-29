import { expect, test } from 'vitest';
import { contrast } from './contrast';

test('đen trên trắng là 21, thứ tự không quan trọng', () => {
  expect(contrast('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
  expect(contrast('#FFFFFF', '#000000')).toBeCloseTo(21, 5);
});
