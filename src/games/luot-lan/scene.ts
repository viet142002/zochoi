import {
  BoxGeometry, type BufferGeometry, CircleGeometry, Color, ConeGeometry, Float32BufferAttribute, Fog, Group,
  InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, type PerspectiveCamera, PlaneGeometry, Quaternion, Vector3,
} from 'three';
import type { Settings } from '../../core/types';
import { createThreeStage } from '../_shared/three-stage';
import { FREE, feetY, laneX, LOW, OBSTACLE, type RunState, TALL, VIEW_M } from './logic';

export const COLORS = {
  sky: '#BFE3FF', grass: '#19A974', road: '#35426A', line: '#FFFFFF', low: '#FFC53D', tall: '#FF6B57', runner: '#8FD3FF',
} as const;
export const ROAD_HALF_W = 7;

const BLOCKS = 30;
const LINE_PERIOD = 8;
const LINE_LENGTH = 3;
const TREE_PERIOD = 12;
const TREE_X = 9.5;
const NEAR_Z = 12; // vật lùi qua mốc này là đã khuất sau máy quay
const FALL_ANGLE = (80 * Math.PI) / 180;

export function placeCamera(camera: PerspectiveCamera, runnerX: number): void {
  camera.fov = 65;
  camera.near = 0.1;
  camera.far = 200;
  camera.position.set(runnerX * 0.7, 5.5, 8);
  camera.lookAt(runnerX * 0.7, 1, -10);
  camera.updateProjectionMatrix();
}

/** Hộp có màu đỉnh theo mặt, thay cho đèn: hai bên tối hơn mặt trước và mặt trên. */
function shadedBox(w: number, h: number, d: number): BoxGeometry {
  const box = new BoxGeometry(w, h, d);
  // Thứ tự mặt của BoxGeometry: +x, -x, +y, -y, +z, -z; mỗi mặt 4 đỉnh.
  const colors = Array.from({ length: 24 }, (_, i) => (i < 8 ? 0.75 : 1)).flatMap((k) => [k, k, k]);
  box.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return box;
}

const shaded = (color: string) => new MeshBasicMaterial({ vertexColors: true, color });
const flat = (color: string) => new MeshBasicMaterial({ color });

function instances(geometry: BufferGeometry, material: MeshBasicMaterial, count: number): InstancedMesh {
  const mesh = new InstancedMesh(geometry, material, count);
  mesh.frustumCulled = false; // khối bao của InstancedMesh chỉ tính một lần
  mesh.count = 0;
  return mesh;
}

export interface LaneScene {
  /** `ahead`: mét chạy thêm trong phần bước lẻ; `fall`: 0 đến 1 sau khi đâm. */
  draw(s: RunState, o: { ahead: number; dt: number; fall: number }): void;
  destroy(): void;
}

export function createLaneScene(el: HTMLElement, o: {
  quality: Settings['quality3d']; reducedMotion: boolean; label: string; onError(e: unknown): void;
}): LaneScene {
  const stage = createThreeStage(el, { quality: o.quality, onError: o.onError });
  const canvas = stage.renderer.domElement;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', o.label);
  const { scene } = stage;
  scene.background = new Color(COLORS.sky);
  scene.fog = new Fog(COLORS.sky, 68, 118);

  const ground = (w: number, color: string, y: number) => {
    const mesh = new Mesh(new PlaneGeometry(w, 240), flat(color));
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(0, y, -100);
    scene.add(mesh);
  };
  ground(200, COLORS.grass, -0.03);
  ground(2 * ROAD_HALF_W, COLORS.road, 0);

  const low = instances(shadedBox(OBSTACLE.width, OBSTACLE.lowHeight, OBSTACLE.depth), shaded(COLORS.low), BLOCKS);
  const tall = instances(shadedBox(OBSTACLE.width, OBSTACLE.tallHeight, OBSTACLE.depth), shaded(COLORS.tall), BLOCKS);
  const lines = instances(new BoxGeometry(0.12, 0.02, 1), flat(COLORS.line), 40);
  scene.add(low, tall, lines);

  const matrix = new Matrix4();
  const position = new Vector3();
  const rotation = new Quaternion();
  const scale = new Vector3(1, 1, 1);
  const put = (mesh: InstancedMesh, x: number, y: number, z: number, length = 1) => {
    matrix.compose(position.set(x, y, z), rotation, scale.set(1, 1, length));
    mesh.setMatrixAt(mesh.count++, matrix);
  };

  const trees = o.reducedMotion ? null : {
    trunks: instances(shadedBox(0.5, 1.6, 0.5), shaded('#7A4A2B'), 30),
    crowns: instances(new ConeGeometry(1.3, 2.6, 7), flat('#0E6B4A'), 30),
  };
  if (trees) scene.add(trees.trunks, trees.crowns);

  const runner = new Group();
  const part = (w: number, h: number, d: number, color: string, x: number, y: number) => {
    const mesh = new Mesh(shadedBox(w, h, d), shaded(color));
    mesh.position.set(x, y, 0);
    runner.add(mesh);
    return mesh;
  };
  part(0.9, 0.7, 0.45, COLORS.runner, 0, 1.0); // thân
  part(0.5, 0.35, 0.45, '#FFD9B0', 0, 1.52); // đầu
  part(0.56, 0.14, 0.52, '#16203A', 0, 1.73); // mũ
  const legs = [-0.22, 0.22].map((x) => {
    const leg = part(0.3, 0.65, 0.3, COLORS.line, x, 0.65);
    leg.geometry.translate(0, -0.325, 0); // quay quanh hông
    return leg;
  });
  const shadow = new Mesh(
    new CircleGeometry(0.55, 20),
    new MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.3 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  scene.add(runner, shadow);

  return {
    draw(s, { ahead, dt, fall }) {
      // Đang dừng mà mất context thì chờ context về, không báo lỗi.
      if (dt === 0 && stage.renderer.getContext().isContextLost()) return;
      const distance = s.distance + ahead;

      low.count = tall.count = 0;
      for (const row of s.rows) {
        const z = -(row.z - distance);
        if (z > NEAR_Z || z < -VIEW_M - 10) continue;
        row.cells.forEach((cell, i) => {
          if (cell === FREE) return;
          const height = cell === LOW ? OBSTACLE.lowHeight : OBSTACLE.tallHeight;
          put(cell === TALL ? tall : low, laneX(i), height / 2, z);
        });
      }

      lines.count = 0;
      for (const x of [-1.2, 1.2]) {
        if (o.reducedMotion) put(lines, x, 0.01, -90, 200);
        else {
          for (let k = -1; k * LINE_PERIOD < VIEW_M + 10; k++) {
            put(lines, x, 0.01, (distance % LINE_PERIOD) - k * LINE_PERIOD, LINE_LENGTH);
          }
        }
      }

      if (trees) {
        trees.trunks.count = trees.crowns.count = 0;
        for (let k = 0; k * TREE_PERIOD < VIEW_M + 10; k++) {
          const z = NEAR_Z - k * TREE_PERIOD + (distance % TREE_PERIOD);
          for (const x of [-TREE_X, TREE_X]) {
            put(trees.trunks, x, 0.8, z);
            put(trees.crowns, x, 2.9, z);
          }
        }
        trees.crowns.instanceMatrix.needsUpdate = trees.trunks.instanceMatrix.needsUpdate = true;
      }
      low.instanceMatrix.needsUpdate = tall.instanceMatrix.needsUpdate = lines.instanceMatrix.needsUpdate = true;

      const y = feetY(s.jump);
      runner.position.set(s.x, y, 0);
      runner.rotation.x = o.reducedMotion ? 0 : FALL_ANGLE * fall; // ngửa ra sau
      const swing = o.reducedMotion || s.jump !== null || fall > 0 ? 0 : Math.sin(distance * 2) * 0.6;
      legs[0]!.rotation.x = swing;
      legs[1]!.rotation.x = -swing;
      shadow.position.set(s.x, 0.02, 0);

      placeCamera(stage.camera, s.x);
      stage.render(dt); // cuối cùng: mất context thì game bị hủy ngay trong lời gọi này
    },
    destroy: () => stage.destroy(),
  };
}
