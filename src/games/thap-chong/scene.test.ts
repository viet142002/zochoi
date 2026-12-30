import type { Object3D, Scene } from 'three';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { fakeContext } from '../../core/testing/fake-ctx';
import { createTowerScene } from './scene';
import { vi as t } from './vi';

const gl = vi.hoisted(() => ({ scene: null as unknown }));

vi.mock('three', async (original) => ({
  ...(await original<typeof import('three')>()),
  WebGLRenderer: class {
    domElement = document.createElement('canvas');
    setPixelRatio() {}
    setSize() {}
    render(scene: Scene) { gl.scene = scene; }
    getContext() { return { isContextLost: () => false }; }
    dispose() {}
    forceContextLoss() {}
  },
}));

beforeEach(() => void vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] }));
afterEach(() => void vi.useRealTimers());

function start() {
  const el = document.createElement('div');
  const game = createTowerScene(el, fakeContext({ difficulty: 'easy' }), t);
  game.resume();
  const root = el.firstElementChild!;
  return {
    game,
    // Mức Dễ: khối ở -3,5 + 2 × giây.
    dropAfter(ms: number) {
      vi.advanceTimersByTime(ms);
      root.dispatchEvent(new PointerEvent('pointerdown', { button: 0, isPrimary: true }));
    },
    visible: (name: string) => (gl.scene as Object3D).getObjectByName(name)!.visible,
  };
}

test('cắt rồi trượt ngay: mảnh cắt không treo lại giữa trời', () => {
  const { game, dropAfter, visible } = start();
  dropAfter(1250); // lệch khoảng 1: cắt
  expect(visible('piece')).toBe(true);
  dropAfter(200); // lệch khoảng 3,1: trượt, khi mảnh còn đang rơi
  vi.advanceTimersByTime(100);
  expect(visible('piece')).toBe(false);
  game.destroy();
});

test('khớp rồi cắt ngay: khung trắng của lần khớp tắt', () => {
  const { game, dropAfter, visible } = start();
  dropAfter(1750); // khớp
  dropAfter(270); // lệch khoảng 2,96: cắt, khi khung còn hiện
  vi.advanceTimersByTime(20);
  expect(visible('frame')).toBe(false);
  expect(visible('piece')).toBe(true);
  game.destroy();
});

test('tạm dừng giữa hai khung hình: khối đứng đúng chỗ của đồng hồ đã lưu', () => {
  vi.stubEnv('MODE', 'test');
  const el = document.createElement('div');
  const game = createTowerScene(el, fakeContext({ difficulty: 'easy' }), t);
  game.resume();
  vi.advanceTimersByTime(1005);
  game.pause();
  const root = el.firstElementChild as HTMLElement;
  expect(Number(root.dataset.offset)).toBeCloseTo(-3.5 + 2 * 1.005, 6);
  game.destroy();
  vi.unstubAllEnvs();
});
