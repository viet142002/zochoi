import { expect, test } from 'vitest';
import { PARAMS, type TowerParams } from './difficulty';
import { axisOf, drop, newTower, offsetAt, parseSaved, speedAt, tapElapsed, type TowerState } from './logic';

const { easy, medium, hard } = PARAMS;
const top = (s: TowerState) => s.blocks.at(-1)!;
const windowMs = (p: TowerParams, floors: number) => (2 * p.tolerance / speedAt(p.speed, floors)) * 1000;

test('thông số ba mức', () => {
  expect(PARAMS).toEqual({ easy: { speed: 2, tolerance: 0.24 }, medium: { speed: 3, tolerance: 0.12 }, hard: { speed: 4, tolerance: 0.09 } });
});
test.each([[easy, 240, 160], [medium, 80, 53.33], [hard, 45, 30]])('cửa sổ khớp ở tầng 0 và tầng 50', (p, start, max) => {
  expect(windowMs(p, 0)).toBeCloseTo(start, 1);
  expect(windowMs(p, 50)).toBeCloseTo(max, 1);
  expect(windowMs(p, 500)).toBeCloseTo(max, 1);
});
test('khối chạy qua lại quanh tâm', () => {
  expect(offsetAt(0, 2)).toBe(-3.5);
  expect(offsetAt(1750, 2)).toBeCloseTo(0);
  expect(offsetAt(3500, 2)).toBeCloseTo(3.5);
  expect(offsetAt(5250, 2)).toBeCloseTo(0);
  expect(offsetAt(7000, 2)).toBeCloseTo(-3.5);
});
test('trục đổi luân phiên', () => expect([0, 1, 2].map(axisOf)).toEqual(['x', 'z', 'x']));

test('lệch trong ngưỡng: thẳng hàng, giữ kích thước', () => {
  const r = drop(newTower(), 0.23, easy.tolerance);
  expect(r).toMatchObject({ kind: 'perfect', piece: null });
  expect(r.state.floors).toBe(1);
  expect(top(r.state)).toEqual({ x: 0, z: 0, w: 3, d: 3 });
});
test.each([[1, 0.5, 2], [-1, -0.5, -2]])('lệch %d: cắt phần thừa đúng phía', (offset, x, pieceX) => {
  const r = drop(newTower(), offset, easy.tolerance);
  expect(r).toMatchObject({ kind: 'cut', piece: { x: pieceX, z: 0, w: 1, d: 3 } });
  expect(top(r.state)).toEqual({ x, z: 0, w: 2, d: 3 });
});
test('tầng lẻ cắt theo trục z', () => {
  const r = drop(drop(newTower(), 1, 0.24).state, 1, 0.24);
  expect(top(r.state)).toEqual({ x: 0.5, z: 0.5, w: 2, d: 2 });
});
test('lệch đúng bằng cạnh là hết ván, tháp không đổi, cả khối rơi', () => {
  const s = newTower();
  const r = drop(s, 3, easy.tolerance);
  expect(r).toMatchObject({ kind: 'miss', piece: { x: 3, z: 0, w: 3, d: 3 } });
  expect(r.state).toEqual(s);
});
test('khối nhỏ hơn ngưỡng vẫn khớp khi lệch trong ngưỡng', () => {
  const s = { floors: 2, blocks: [{ x: 0, z: 0, w: 0.1, d: 1 }] };
  expect(drop(s, 0.2, easy.tolerance).kind).toBe('perfect');
  expect(drop(s, 0.2, hard.tolerance).kind).toBe('miss');
});
test('drop không sửa trạng thái cũ; chỉ giữ 48 khối trên cùng', () => {
  const first = newTower();
  let s = first;
  for (let i = 0; i < 100; i++) s = drop(s, 0, 0.09).state;
  expect(first).toEqual(newTower());
  expect(s.floors).toBe(100);
  expect(s.blocks).toHaveLength(48);
});
test.each([
  [1000, 5000, 4980, 980],   // chạm 20 ms trước khi xử lý
  [1000, 5000, 5010, 1000],  // sự kiện ở tương lai
  [1000, 5000, 100, 1000],   // đồng hồ lệch
  [10, 5000, 4980, 0],       // chạm trước khi khối xuất hiện
])('tapElapsed(%d, %d, %d) = %d', (e, now, ev, out) => expect(tapElapsed(e, now, ev)).toBe(out));

const saved = { floors: 2, blocks: [{ x: 0, z: 0, w: 3, d: 3 }], blockMs: 400 };
test('ván dở đi qua JSON không đổi', () => expect(parseSaved(JSON.parse(JSON.stringify(saved)))).toEqual(saved));
test.each([null, {}, { ...saved, floors: -1 }, { ...saved, floors: 1.5 }, { ...saved, blocks: [] },
  { ...saved, blocks: Array(49).fill(saved.blocks[0]) }, { ...saved, blockMs: null }, { ...saved, blockMs: -1 },
  { ...saved, blocks: [{ x: 0, z: 0, w: 0, d: 3 }] }, { ...saved, blocks: [{ x: 0, z: 0, w: 4, d: 3 }] },
  { ...saved, blocks: [{ x: '0', z: 0, w: 3, d: 3 }] }])('từ chối ván dở hỏng %#', (raw) => expect(() => parseSaved(raw)).toThrow());
