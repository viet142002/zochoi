import {
  BoxGeometry, CircleGeometry, Color, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry,
  Quaternion, RingGeometry, SphereGeometry, TorusGeometry, Vector3,
} from 'three';
import type { Settings } from '../../core/types';
import { createThreeStage } from '../_shared/three-stage';
import { BALL_R, FALL_S, HOLE_R } from './difficulty';
import type { Game, Vec } from './logic';

export const COLORS = {
  background: '#FFC53D', floor: '#FFF6DC', wall: '#8A5A12', hole: '#16203A', ball: '#3867FF', goal: '#0B6E4A',
} as const;
export const FOV = 40;

const WALL_H = 0.45;
const MAX_TILT = (6 * Math.PI) / 180;
const SIDE_PX = 24; // tổng lề trái phải

export function fitCamera(o: { width: number; height: number; top: number; bottom: number; board: number }) {
  const availW = o.width - SIDE_PX;
  const availH = o.height - o.top - o.bottom;
  const unitsPerPx = Math.max(o.board / availW, o.board / availH);
  return {
    distance: (unitsPerPx * o.height) / 2 / Math.tan(((FOV / 2) * Math.PI) / 180),
    z: (o.height / 2 - (o.top + availH / 2)) * unitsPerPx, // camera dời theo z, bàn đứng yên ở gốc
  };
}

const flat = (color: string, opacity = 1) => new MeshBasicMaterial({ color, transparent: opacity < 1, opacity });

export function createScene(el: HTMLElement, frame: HTMLElement, o: {
  game: Game; quality: Settings['quality3d']; reducedMotion: boolean; label: string; onError(e: unknown): void;
}): { render(input: Vec, dt: number): void; destroy(): void } {
  const { game } = o;
  const { size, holes } = game.maze;
  const stage = createThreeStage(el, { quality: o.quality, onError: o.onError });
  const { scene, camera } = stage;
  const canvas = stage.renderer.domElement;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', o.label);
  scene.background = new Color(COLORS.background);

  const board = new Group();
  scene.add(board);
  /** Hình phẳng nằm trên sàn, tại tọa độ game (x, y). */
  const lay = (mesh: Mesh, x: number, y: number, height: number) => {
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x - size / 2, height, y - size / 2);
    board.add(mesh);
    return mesh;
  };
  const cellX = (c: number) => (c % size) + 0.5;
  const cellY = (c: number) => Math.floor(c / size) + 0.5;

  lay(new Mesh(new PlaneGeometry(size, size), flat(COLORS.floor)), size / 2, size / 2, 0);

  const walls = new InstancedMesh(new BoxGeometry(1, WALL_H, 1), flat(COLORS.wall), game.walls.length);
  const matrix = new Matrix4();
  const upright = new Quaternion();
  game.walls.forEach((r, i) => {
    const center = new Vector3((r.x0 + r.x1) / 2 - size / 2, WALL_H / 2, (r.y0 + r.y1) / 2 - size / 2);
    walls.setMatrixAt(i, matrix.compose(center, upright, new Vector3(r.x1 - r.x0, 1, r.y1 - r.y0)));
  });
  board.add(walls);

  for (const c of holes) {
    lay(new Mesh(new CircleGeometry(HOLE_R, 24), flat(COLORS.hole)), cellX(c), cellY(c), 0.01);
    lay(new Mesh(new RingGeometry(HOLE_R, HOLE_R + 0.06, 24), flat(COLORS.wall)), cellX(c), cellY(c), 0.012);
  }

  // Đích: ô xanh có cờ. Cờ nằm phẳng vì máy quay nhìn thẳng xuống.
  const goal = size * size - 1;
  lay(new Mesh(new PlaneGeometry(0.7, 0.7), flat(COLORS.goal)), cellX(goal), cellY(goal), 0.01);
  lay(new Mesh(new PlaneGeometry(0.06, 0.5), flat(COLORS.floor)), cellX(goal) - 0.15, cellY(goal), 0.02);
  lay(new Mesh(new CircleGeometry(0.2, 3), flat(COLORS.floor)), cellX(goal) + 0.08, cellY(goal) - 0.12, 0.02);

  const ball = new Mesh(new SphereGeometry(BALL_R, 24, 16), flat(COLORS.ball));
  ball.add(new Mesh(new TorusGeometry(BALL_R, 0.03, 8, 32), flat('#FFFFFF'))); // thấy bi xoay
  board.add(ball);
  const shadow = lay(new Mesh(new CircleGeometry(BALL_R, 24), flat('#000000', 0.25)), 0, 0, 0.015);

  let last = { x: game.ball.x, y: game.ball.y };
  const axis = new Vector3();
  const spin = new Quaternion();

  function place(input: Vec, dt: number) {
    const b = game.ball;
    const dx = b.x - last.x;
    const dz = b.y - last.y;
    const moved = Math.hypot(dx, dz);
    last = { x: b.x, y: b.y };
    if (moved > 0 && moved < 1) { // xa hơn là bi vừa được đặt lại
      ball.quaternion.premultiply(spin.setFromAxisAngle(axis.set(dz, 0, -dx).divideScalar(moved), moved / BALL_R));
    }
    const sink = game.falling > 0 ? game.falling / FALL_S : 1;
    ball.visible = !(o.reducedMotion && game.falling > 0);
    shadow.visible = game.falling === 0;
    ball.scale.setScalar(sink);
    ball.position.set(b.x - size / 2, BALL_R * sink, b.y - size / 2);
    shadow.position.set(ball.position.x + 0.07, shadow.position.y, ball.position.z + 0.07);
    if (o.reducedMotion) return;
    const k = 1 - Math.exp(-10 * dt);
    board.rotation.z += (-input.x * MAX_TILT - board.rotation.z) * k;
    board.rotation.x += (input.y * MAX_TILT - board.rotation.x) * k;
  }

  camera.fov = FOV;
  camera.near = 1;
  camera.far = 200;
  camera.up.set(0, 0, -1);
  function fit() {
    const height = el.clientHeight;
    const bottom = height - frame.offsetTop - frame.offsetHeight;
    if (!el.clientWidth || !frame.offsetHeight) return;
    const f = fitCamera({ width: el.clientWidth, height, top: frame.offsetTop, bottom, board: size });
    camera.position.set(0, f.distance, f.z);
    camera.lookAt(0, 0, f.z);
    camera.updateProjectionMatrix();
  }
  // Đang dừng mà mất context thì chờ context về, không báo lỗi.
  const still = () => !stage.renderer.getContext().isContextLost() && stage.render(0);
  fit();
  place({ x: 0, y: 0 }, 0);
  // Tạo sau stage để chạy sau observer của stage.
  const observer = new ResizeObserver(() => {
    fit();
    still();
  });
  observer.observe(el);
  observer.observe(frame);

  return {
    render(input, dt) {
      place(input, dt);
      if (dt === 0) still();
      else stage.render(dt); // cuối cùng: mất context thì game bị hủy ngay trong lời gọi này
    },
    destroy() {
      observer.disconnect();
      stage.destroy();
    },
  };
}
