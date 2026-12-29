import { InstancedMesh, type Mesh, PerspectiveCamera, Scene, type ShaderMaterial, Texture, WebGLRenderer } from 'three';
import type { Settings } from '../../core/types';

export function pixelRatioSteps(quality: Settings['quality3d'], deviceRatio: number): number[] {
  if (quality === 'low') return [1];
  const top = Math.min(deviceRatio, 2);
  return quality === 'high' ? [top] : [top, ...[1.5, 1].filter((r) => r < top)];
}

/** Gọi `onLow` khi fps trung bình của một đoạn 2 giây dưới 30. */
export function createFpsGuard(onLow: () => void): (dt: number) => void {
  let time = 0;
  let frames = 0;
  return (dt) => {
    if (dt <= 0) return;
    time += dt;
    frames++;
    if (time < 2 - 1e-9) return; // sai số cộng dồn
    const fps = Math.round(frames / time); // làm tròn: máy khóa 30 fps đo ra quanh 29,9
    time = frames = 0;
    if (fps < 30) onLow();
  };
}

/** Sân khấu Three.js dùng chung cho các game 3D. Vòng lặp thuộc về game. */
export function createThreeStage(el: HTMLElement, o: { quality: Settings['quality3d']; onError(e: unknown): void }) {
  const renderer = new WebGLRenderer({ antialias: o.quality !== 'low' }); // không có WebGL thì ném ở đây
  const scene = new Scene();
  const camera = new PerspectiveCamera();
  const canvas = renderer.domElement;
  canvas.style.cssText = 'display: block; width: 100%; height: 100%';
  el.append(canvas);

  const ratios = pixelRatioSteps(o.quality, devicePixelRatio);
  let step = 0;
  renderer.setPixelRatio(ratios[0]!);
  const guard = createFpsGuard(() => {
    if (step < ratios.length - 1) renderer.setPixelRatio(ratios[++step]!);
  });

  let lost = false;
  let reported = false;
  let destroyed = false;
  const draw = () => renderer.render(scene, camera);

  function resize(width: number, height: number) {
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    if (!lost) draw();
  }
  const onLost = () => {
    lost = true;
  };
  // Đăng ký sau khi tạo renderer: Three.js khôi phục trước rồi mới vẽ.
  const onRestored = () => {
    lost = false;
    draw();
  };
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);
  resize(el.clientWidth, el.clientHeight);
  const observer = new ResizeObserver((entries) => {
    const { width, height } = entries.at(-1)!.contentRect;
    resize(width, height);
  });
  observer.observe(el);

  return {
    scene,
    camera,
    renderer,
    render(dt: number) {
      if (destroyed) return;
      if (lost) {
        if (!reported) {
          reported = true;
          o.onError(new Error('Mất WebGL context'));
        }
        return;
      }
      guard(dt); // trước khi vẽ: đổi pixel ratio làm trống canvas
      draw();
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      observer.disconnect();
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      const free = (value: unknown) => {
        if (value instanceof Texture) value.dispose();
      };
      scene.traverse((object) => {
        const { geometry, material } = object as Partial<Mesh>; // Line, Points, Sprite cũng có hai trường này
        geometry?.dispose();
        for (const m of [material ?? []].flat()) {
          Object.values(m).forEach(free);
          Object.values((m as Partial<ShaderMaterial>).uniforms ?? {}).forEach((u) => free(u.value));
          m.dispose();
        }
        if (object instanceof InstancedMesh) object.dispose();
      });
      [scene.background, scene.environment].forEach(free);
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
