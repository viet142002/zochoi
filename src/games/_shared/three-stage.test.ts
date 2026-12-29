import {
  BoxGeometry, BufferGeometry, InstancedMesh, Line, LineBasicMaterial, Mesh, MeshBasicMaterial, type PerspectiveCamera,
  Points, PointsMaterial, type Scene, ShaderMaterial, Texture,
} from 'three';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createFpsGuard, createThreeStage, pixelRatioSteps } from './three-stage';

const gl = vi.hoisted(() => ({ calls: [] as string[], ratios: [] as number[], renders: 0, broken: false }));

vi.mock('three', async (original) => ({
  ...(await original<typeof import('three')>()),
  WebGLRenderer: class {
    domElement = document.createElement('canvas');
    constructor() {
      if (gl.broken) throw new Error('Không có WebGL');
    }
    setPixelRatio(ratio: number) { gl.ratios.push(ratio); }
    setSize() {}
    render(_scene: Scene, _camera: PerspectiveCamera) { gl.renders++; }
    dispose() { gl.calls.push('dispose'); }
    forceContextLoss() {
      gl.calls.push('forceContextLoss');
      this.domElement.dispatchEvent(new Event('webglcontextlost'));
    }
  },
}));

let resize: (width: number, height: number) => void;
let disconnected = false;
beforeEach(() => {
  Object.assign(gl, { calls: [], ratios: [], renders: 0, broken: false });
  disconnected = false;
  vi.stubGlobal('devicePixelRatio', 3);
  vi.stubGlobal('ResizeObserver', class {
    constructor(callback: (entries: { contentRect: { width: number; height: number } }[]) => void) {
      resize = (width, height) => callback([{ contentRect: { width, height } }]);
    }
    observe() {}
    disconnect() { disconnected = true; }
  });
});
afterEach(() => vi.unstubAllGlobals());

const make = () => {
  const el = document.createElement('div');
  const onError = vi.fn();
  return { el, onError, stage: createThreeStage(el, { quality: 'auto', onError }) };
};
const fire = (el: HTMLElement, type: string) => el.querySelector('canvas')!.dispatchEvent(new Event(type));
const run = (guard: (dt: number) => void, frames: number, dt: number) => {
  for (let i = 0; i < frames; i++) guard(dt);
};

test.each([
  ['auto', 3, [2, 1.5, 1]], ['auto', 2, [2, 1.5, 1]], ['auto', 1.5, [1.5, 1]], ['auto', 1, [1]],
  ['high', 3, [2]], ['high', 1, [1]], ['low', 3, [1]],
] as const)('bậc pixel ratio %s %d', (q, dpr, out) => expect(pixelRatioSteps(q, dpr)).toEqual(out));

describe('đo fps', () => {
  test('25 fps trong 2 giây thì báo thấp một lần, rồi đo lại từ đầu', () => {
    const low = vi.fn();
    const guard = createFpsGuard(low);
    run(guard, 50, 0.04);
    expect(low).toHaveBeenCalledTimes(1);
    run(guard, 49, 0.04);
    expect(low).toHaveBeenCalledTimes(1);
  });
  test.each([
    ['29,9 fps không bị coi là thấp', [[90, 1 / 29.9]]],
    ['một khung khựng 0,1 giây giữa lúc 60 fps không hạ chất lượng', [[60, 1 / 60], [1, 0.1], [60, 1 / 60]]],
    ['dt bằng 0 không được tính', [[500, 0]]],
  ])('%s', (_name, steps) => {
    const low = vi.fn();
    const guard = createFpsGuard(low);
    for (const [frames, dt] of steps) run(guard, frames!, dt!);
    expect(low).not.toHaveBeenCalled();
  });
});

test('auto hạ từng bậc khi fps thấp và dừng ở 1', () => {
  const { stage } = make();
  run(stage.render, 400, 0.05);
  expect(gl.ratios).toEqual([2, 1.5, 1]);
});

test('đổi kích thước khi game đang dừng vẫn cập nhật aspect và vẽ lại', () => {
  const { stage } = make();
  resize(200, 400);
  expect(stage.camera.aspect).toBe(0.5);
  expect(gl.renders).toBe(1);
});

test('kích thước 0 bị bỏ qua', () => {
  const { stage } = make();
  resize(0, 0);
  expect(Number.isFinite(stage.camera.aspect)).toBe(true);
  expect(gl.renders).toBe(0);
});

test('render khi đã mất context: không vẽ, onError đúng một lần', () => {
  const { el, stage, onError } = make();
  fire(el, 'webglcontextlost');
  for (let i = 0; i < 3; i++) stage.render(0.016);
  resize(200, 400);
  expect(gl.renders).toBe(0);
  expect(onError).toHaveBeenCalledTimes(1);
});

test('mất rồi có lại context khi không ai gọi render: không báo lỗi, vẽ lại một khung', () => {
  const { el, onError } = make();
  fire(el, 'webglcontextlost');
  fire(el, 'webglcontextrestored');
  expect(onError).not.toHaveBeenCalled();
  expect(gl.renders).toBe(1);
});

test('destroy dọn đúng thứ tự và không tự báo mất context', () => {
  const { el, stage, onError } = make();
  const geometry = new BoxGeometry();
  const material = new MeshBasicMaterial();
  const instanced = new InstancedMesh(geometry, material, 2);
  const spies = [geometry, material, instanced].map((o) => vi.spyOn(o, 'dispose'));
  stage.scene.add(new Mesh(geometry, material), instanced);
  stage.destroy();
  expect(gl.calls.slice(-2)).toEqual(['dispose', 'forceContextLoss']);
  for (const spy of spies) expect(spy).toHaveBeenCalled();
  expect(disconnected).toBe(true);
  expect(el.childElementCount).toBe(0);
  expect(onError).not.toHaveBeenCalled();
});

test('destroy giải phóng cả Line, Points và mọi texture còn trong scene', () => {
  const { stage } = make();
  const textures = [new Texture(), new Texture(), new Texture()];
  const mesh = new Mesh(new BoxGeometry(), new MeshBasicMaterial({ map: textures[0] }));
  const line = new Line(new BufferGeometry(), new LineBasicMaterial());
  const points = new Points(new BufferGeometry(), new PointsMaterial({ map: textures[1] }));
  const shader = new Mesh(new BoxGeometry(), new ShaderMaterial({ uniforms: { map: { value: textures[2] } } }));
  const disposable: { dispose(): void }[] = [
    ...[mesh, line, points, shader].flatMap((o) => [o.geometry, o.material as MeshBasicMaterial]), ...textures,
  ];
  const spies = disposable.map((o) => vi.spyOn(o, 'dispose'));
  stage.scene.add(mesh, line, points, shader);
  stage.destroy();
  for (const spy of spies) expect(spy).toHaveBeenCalled();
});

test('render sau destroy không làm gì', () => {
  const { stage } = make();
  stage.destroy();
  stage.render(0.016);
  expect(gl.renders).toBe(0);
});

test('không có WebGL thì ném lỗi và el rỗng', () => {
  gl.broken = true;
  const el = document.createElement('div');
  expect(() => createThreeStage(el, { quality: 'auto', onError: vi.fn() })).toThrow();
  expect(el.childElementCount).toBe(0);
});
