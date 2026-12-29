import { expect, test } from 'vitest';
import { SOUNDS } from './sounds';

test('SOUNDS có đủ ba âm, đều là data URI', () => {
  expect(Object.keys(SOUNDS)).toEqual(['place', 'perfect', 'lose']);
  for (const uri of Object.values(SOUNDS)) expect(uri).toMatch(/^data:audio\/wav;base64,/);
});
