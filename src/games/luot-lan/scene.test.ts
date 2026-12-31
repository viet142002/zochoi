import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, test } from 'vitest';
import { contrast } from '../../core/testing/contrast';
import { laneX } from './logic';
import { COLORS, placeCamera, ROAD_HALF_W } from './scene';

const aspects = [360 / 800, 360 / 640, 16 / 9];
const runners = [0, 1, 2].map(laneX);

function camera(aspect: number, runnerX: number) {
  const c = new PerspectiveCamera();
  c.aspect = aspect;
  placeCamera(c, runnerX);
  c.updateMatrixWorld();
  return c;
}
const ndc = (aspect: number, runnerX: number, x: number, y: number, z: number) =>
  new Vector3(x, y, z).project(camera(aspect, runnerX));

describe('máy quay', () => {
  test('người chạy luôn nằm trọn trong màn ở cả ba làn', () => {
    for (const a of aspects) {
      for (const lane of runners) {
        for (const x of [lane - 0.45, lane + 0.45]) {
          for (const y of [0, 3.4]) { // 3,4: đỉnh đầu khi nhảy cao nhất
            const p = ndc(a, lane, x, y, 0);
            expect(Math.abs(p.x)).toBeLessThan(0.6);
            expect(p.y).toBeGreaterThan(-0.7);
            expect(p.y).toBeLessThan(0.1);
          }
        }
      }
    }
  });

  test('từ mọi làn, cả ba làn của hàng cách 12 m đều nằm trong màn', () => {
    for (const a of aspects) {
      for (const lane of runners) {
        for (const x of [-3.4, 3.4]) {
          for (const y of [0, 2.2]) expect(Math.abs(ndc(a, lane, x, y, -12).x)).toBeLessThan(1);
        }
      }
    }
  });

  test('hàng xa nhất nằm dưới thanh trên cùng', () => {
    for (const a of aspects) expect(ndc(a, 0, 0, 0, -110).y).toBeLessThan(0.5);
  });

  test('khối ở làn mép luôn hiện trên nền mặt đường', () => {
    for (const lane of runners) {
      const eye = camera(1, lane).position;
      for (const x of [-3.4, 3.4]) {
        const ground = eye.clone().lerp(new Vector3(x, 2.2, -12), eye.y / (eye.y - 2.2)); // tia tới y = 0
        expect(ground.y).toBeCloseTo(0);
        expect(Math.abs(ground.x)).toBeLessThanOrEqual(ROAD_HALF_W);
      }
    }
  });
});

test('khối và người chạy đạt tương phản 3 trên mặt đường', () => {
  for (const c of [COLORS.low, COLORS.tall, COLORS.runner]) expect(contrast(c, COLORS.road)).toBeGreaterThanOrEqual(3);
});
