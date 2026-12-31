import { expect, test } from 'vitest';
import { contrast } from '../../core/testing/contrast';
import { COLORS, fitCamera, FOV } from './scene';

test('màn 390x844: bàn 15 ô vừa bề ngang, lệch theo vùng trống', () => {
  const f = fitCamera({ width: 390, height: 844, top: 64, bottom: 100, board: 15 });
  expect(f.distance).toBeCloseTo(47.52, 1);
  expect(f.z).toBeCloseTo(0.738, 2);
});

test('màn rộng 1280x720 thì vừa theo chiều cao', () => {
  const f = fitCamera({ width: 1280, height: 720, top: 72, bottom: 76, board: 11 });
  const visible = 2 * f.distance * Math.tan((FOV / 2) * (Math.PI / 180)); // đơn vị thế giới theo chiều cao màn
  expect((11 / visible) * 720).toBeCloseTo(720 - 72 - 76, 6);
});

test('bi, tường, hố, đích đạt tương phản từ 3 so với sàn', () => {
  for (const k of ['ball', 'wall', 'hole', 'goal'] as const) expect(contrast(COLORS[k], COLORS.floor)).toBeGreaterThanOrEqual(3);
});
