import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { createControl } from './control';

let el: HTMLElement;
let c: ReturnType<typeof createControl>;
beforeEach(() => {
  el = document.body.appendChild(document.createElement('div'));
  c = createControl(el);
});
afterEach(() => document.body.replaceChildren());

const pointer = (type: string, x = 100, y = 100, id = 1, target: Element = el) => void target.dispatchEvent(
  new PointerEvent(type, { pointerId: id, clientX: x, clientY: y, bubbles: true }),
);
const drag = (dx: number, dy = 0, id = 1) => {
  pointer('pointerdown', 100, 100, id);
  pointer('pointermove', 100 + dx, 100 + dy, id);
};
const key = (type: 'keydown' | 'keyup', k: string, o: KeyboardEventInit = {}) => {
  const event = new KeyboardEvent(type, { key: k, cancelable: true, bubbles: true, ...o });
  el.dispatchEvent(event);
  return event;
};

test('chưa chạm gì thì null', () => {
  expect(c.input()).toBeNull();
});
test('kéo 80 px sang phải là lực tối đa, 200 px vẫn là 1', () => {
  drag(80);
  expect(c.input()).toEqual({ x: 1, y: 0 });
  pointer('pointermove', 300);
  expect(c.input()).toEqual({ x: 1, y: 0 });
});
test('kéo 4 px nằm trong vùng chết: {0, 0}, không phải null', () => {
  drag(4);
  expect(c.input()).toEqual({ x: 0, y: 0 });
});
test('kéo 44 px là nửa lực', () => {
  drag(44);
  expect(c.input()!.x).toBeCloseTo(0.5, 5);
});
test('nhấc tay hoặc pointercancel thì về null', () => {
  for (const end of ['pointerup', 'pointercancel']) {
    drag(80);
    pointer(end);
    expect(c.input()).toBeNull();
  }
});
test('ngón thứ hai bị bỏ qua', () => {
  drag(80);
  drag(-200, 0, 2);
  expect(c.input()).toEqual({ x: 1, y: 0 });
  pointer('pointerup', 0, 100, 2);
  expect(c.input()).toEqual({ x: 1, y: 0 });
});
test('ngón tì yên trên màn không chiếm quyền của ngón đang kéo', () => {
  pointer('pointerdown', 20, 600, 1);
  pointer('pointermove', 23, 602, 1);
  drag(0, 80, 2);
  expect(c.input()).toEqual({ x: 0, y: 1 });
  pointer('pointerup', 100, 180, 2);
  expect(c.input()).toEqual({ x: 0, y: 0 }); // chỉ còn ngón tì
});
test('chạm vào button không bắt đầu kéo', () => {
  const button = el.appendChild(document.createElement('button'));
  pointer('pointerdown', 100, 100, 1, button);
  pointer('pointermove', 200);
  expect(c.input()).toBeNull();
});
test('hai mũi tên vuông góc cho vector dài 1', () => {
  key('keydown', 'ArrowRight');
  key('keydown', 'ArrowDown');
  const v = c.input()!;
  expect(Math.hypot(v.x, v.y)).toBeCloseTo(1, 5);
  expect(v.x).toBeGreaterThan(0);
  expect(v.y).toBeGreaterThan(0);
});
test('hai mũi tên ngược nhau triệt tiêu', () => {
  key('keydown', 'ArrowLeft');
  key('keydown', 'ArrowRight');
  expect(c.input()).toEqual({ x: 0, y: 0 });
  key('keyup', 'ArrowLeft');
  expect(c.input()).toEqual({ x: 1, y: 0 });
});
test('phím thắng lần kéo', () => {
  drag(80);
  key('keydown', 'ArrowUp');
  expect(c.input()).toEqual({ x: 0, y: -1 });
  key('keyup', 'ArrowUp');
  expect(c.input()).toEqual({ x: 1, y: 0 });
});
test('mũi tên gọi preventDefault, Escape và Alt+mũi tên thì không', () => {
  expect(key('keydown', 'ArrowUp').defaultPrevented).toBe(true);
  expect(key('keydown', 'Escape').defaultPrevented).toBe(false);
  expect(key('keydown', 'ArrowLeft', { altKey: true }).defaultPrevented).toBe(false);
});
test('clear hoặc focus rời khỏi el thì quên phím đang giữ', () => {
  const inside = el.appendChild(document.createElement('button'));
  key('keydown', 'ArrowUp');
  el.dispatchEvent(new FocusEvent('focusout', { relatedTarget: inside, bubbles: true }));
  expect(c.input()).not.toBeNull();
  el.dispatchEvent(new FocusEvent('focusout', { relatedTarget: document.body, bubbles: true }));
  expect(c.input()).toBeNull();
  key('keydown', 'ArrowUp');
  drag(80);
  c.clear();
  expect(c.input()).toBeNull();
});
test('sau clear, phím lặp (event.repeat) không tính cho tới lần nhấn mới', () => {
  key('keydown', 'ArrowUp');
  c.clear();
  key('keydown', 'ArrowUp', { repeat: true });
  expect(c.input()).toBeNull();
  key('keydown', 'ArrowUp');
  expect(c.input()).toEqual({ x: 0, y: -1 });
});
test('destroy gỡ mọi sự kiện', () => {
  const removed = vi.spyOn(el, 'removeEventListener');
  c.destroy();
  expect(removed.mock.calls.map(([type]) => type).sort())
    .toEqual(['focusout', 'keydown', 'keyup', 'pointercancel', 'pointerdown', 'pointermove', 'pointerup']);
  drag(80);
  key('keydown', 'ArrowUp');
  expect(c.input()).toBeNull();
});
