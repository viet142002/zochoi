import { beforeEach, expect, test } from 'vitest';
import { onSwipe, type SwipeDirection } from './swipe';

let el: HTMLElement;
let calls: SwipeDirection[];
let off: () => void;

beforeEach(() => {
  el = document.createElement('div');
  calls = [];
  off = onSwipe(el, (d) => calls.push(d));
});

function fire(type: string, x: number, y: number, pointerId = 1, isPrimary = true) {
  el.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, pointerId, isPrimary }));
}

test('kéo phải 30 px báo right đúng một lần', () => {
  fire('pointerdown', 100, 100);
  fire('pointermove', 130, 100);
  fire('pointermove', 180, 100);
  fire('pointerup', 180, 100);
  expect(calls).toEqual(['right']);
});

test('kéo 20 px không báo gì', () => {
  fire('pointerdown', 100, 100);
  fire('pointermove', 120, 100);
  fire('pointerup', 120, 100);
  fire('pointermove', 200, 100);
  expect(calls).toEqual([]);
});

test('ngón thứ hai bị bỏ qua', () => {
  fire('pointerdown', 100, 100, 1);
  fire('pointerdown', 200, 200, 2, false);
  fire('pointermove', 260, 200, 2, false);
  fire('pointermove', 70, 100, 1);
  expect(calls).toEqual(['left']);
});

test('kéo dọc báo up, down; hàm gỡ ngừng nghe', () => {
  fire('pointerdown', 0, 100);
  fire('pointermove', 5, 60);
  fire('pointerup', 5, 60);
  fire('pointerdown', 0, 100);
  fire('pointermove', 5, 140);
  off();
  fire('pointerdown', 0, 0);
  fire('pointermove', 50, 0);
  expect(calls).toEqual(['up', 'down']);
});
