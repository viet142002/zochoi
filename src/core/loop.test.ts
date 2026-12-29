import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { createLoop } from './loop';

const pending = new Map<number, FrameRequestCallback>();
let nextId = 0;

beforeEach(() => {
  pending.clear();
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    pending.set(++nextId, cb);
    return nextId;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => pending.delete(id));
});
afterEach(() => vi.unstubAllGlobals());

function step(t: number) {
  const cbs = [...pending.values()];
  pending.clear();
  for (const cb of cbs) cb(t);
}

test('dt tính bằng giây và bị chặn ở 0.1', () => {
  const dts: number[] = [];
  const loop = createLoop((dt) => dts.push(dt));
  loop.start();
  loop.start();
  expect(pending.size).toBe(1);
  step(0);
  step(16);
  step(5016);
  expect(dts).toEqual([0.016, 0.1]);
});

test('stop trong frame thì không còn khung nào', () => {
  const loop = createLoop(() => loop.stop());
  loop.start();
  step(0);
  step(16);
  expect(pending.size).toBe(0);
});
