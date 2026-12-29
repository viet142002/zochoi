import {
  BackSide, BoxGeometry, Color, DirectionalLight, HemisphereLight, InstancedMesh, Matrix4, Mesh,
  MeshBasicMaterial, MeshLambertMaterial, Quaternion, SRGBColorSpace, Vector3,
} from 'three';
import { createClock } from '../../core/clock';
import { createLoop } from '../../core/loop';
import type { GameContext, GameInstance } from '../../core/types';
import type { Messages } from '../../i18n';
import { createThreeStage } from '../_shared/three-stage';
import { PARAMS } from './difficulty';
import {
  axisOf, BLOCK_HEIGHT, type Block, DROP_GUARD_MS, drop, KEEP_BLOCKS, newTower, offsetAt, parseSaved, speedAt,
  tapElapsed, type TowerState,
} from './logic';
import type { vi } from './vi';

const INK = '#16203A';
const MIN_DRAWN = 0.06; // phần còn lại quá mỏng vẫn phải nhìn thấy
const OUTLINE = 0.06;
const PEDESTAL = 20;
const EYE = new Vector3(1, 0.92, 1).normalize();
const TAN_HALF_FOV = Math.tan((10 * Math.PI) / 180);

const colorOf = (level: number) =>
  new Color().setHSL(((212 + 6 * level) % 360) / 360, 0.65, 0.68, SRGBColorSpace);
const centerY = (level: number) => (level + 0.5) * BLOCK_HEIGHT;

function place(mesh: Mesh, block: Block, level: number, grow = 0) {
  mesh.position.set(block.x, centerY(level), block.z);
  mesh.scale.set(Math.max(block.w, MIN_DRAWN) + grow, BLOCK_HEIGHT + grow, Math.max(block.d, MIN_DRAWN) + grow);
}

function buildStage(root: HTMLElement, ctx: GameContext, onError: (e: unknown) => void) {
  const stage = createThreeStage(root, { quality: ctx.settings.quality3d, onError });
  const box = new BoxGeometry(1, 1, 1);
  const lambert = () => new MeshLambertMaterial();
  const ink = new MeshBasicMaterial({ color: INK, side: BackSide }); // vỏ lớn hơn: viền dày hơn LineSegments 1 px

  const tower = new InstancedMesh(box, lambert(), KEEP_BLOCKS);
  tower.frustumCulled = false; // khối bao của InstancedMesh không tự cập nhật
  const moving = new Mesh(box, lambert());
  const movingEdge = new Mesh(box, ink);
  const topEdge = new Mesh(box, ink);
  const pedestal = new Mesh(box, new MeshLambertMaterial({ color: '#2B3A7A' }));
  pedestal.position.y = -PEDESTAL / 2;
  pedestal.scale.set(3, PEDESTAL, 3);
  const sun = new DirectionalLight('#FFFFFF', 1.5);
  sun.position.set(0.5, 1, 0.2); // ba mặt nhìn thấy có ba độ sáng
  stage.scene.background = new Color('#B9A7FF');
  stage.scene.add(tower, moving, movingEdge, topEdge, pedestal, new HemisphereLight('#FFFFFF', '#8890B0', 1.8), sun);
  return { stage, tower, moving, movingEdge, topEdge };
}

export function createTowerScene(el: HTMLElement, ctx: GameContext, t: Messages<typeof vi>): GameInstance {
  // Ván dở hỏng thì ném ở đây, trước khi thêm gì vào el.
  const saved = ctx.savedState === undefined ? undefined : parseSaved(ctx.savedState);
  const params = PARAMS[ctx.difficulty];
  let state: TowerState = saved ? { floors: saved.floors, blocks: saved.blocks } : newTower();
  let clock = createClock(saved?.blockMs);
  let offset = 0;
  let running = false;
  let over = false;

  const root = document.createElement('div');
  root.className = 'thap-chong-root';
  root.tabIndex = 0;
  root.setAttribute('role', 'button');
  root.setAttribute('aria-label', t.dropLabel);
  root.setAttribute('data-autofocus', '');
  const hint = document.createElement('p');
  hint.className = 'thap-chong-hint';
  hint.textContent = matchMedia('(pointer: coarse)').matches ? t.hintTouch : t.hintKeyboard;
  el.append(root);

  let built: ReturnType<typeof buildStage>;
  try {
    built = buildStage(root, ctx, (error) => {
      ctx.onSave();
      ctx.onError(error);
    });
  } catch (error) {
    root.remove();
    throw error;
  }
  const { stage, tower, moving, movingEdge, topEdge } = built;
  root.append(hint);

  const speed = () => speedAt(params.speed, state.floors);
  const cameraGoal = () => (state.floors + 1) * BLOCK_HEIGHT - 1;
  let cameraY = cameraGoal();

  function aimCamera(dt: number) {
    const goal = cameraGoal();
    cameraY += (goal - cameraY) * (ctx.reducedMotion || !dt ? 1 : 1 - Math.exp(-8 * dt));
    // Bề ngang thấy ít nhất 8 đơn vị, bề cao ít nhất 12.
    const distance = Math.max(8 / stage.camera.aspect, 12) / (2 * TAN_HALF_FOV);
    stage.camera.fov = 20;
    stage.camera.position.copy(EYE).multiplyScalar(distance);
    stage.camera.position.y += cameraY;
    stage.camera.lookAt(0, cameraY, 0);
    stage.camera.updateProjectionMatrix();
  }

  /** Đặt tháp theo `state`: gọi khi mở ván và sau mỗi lần thả. */
  function buildTower() {
    const matrix = new Matrix4();
    const lowest = state.floors - state.blocks.length + 1;
    state.blocks.forEach((block, i) => {
      const scale = new Vector3(Math.max(block.w, MIN_DRAWN), BLOCK_HEIGHT, Math.max(block.d, MIN_DRAWN));
      matrix.compose(new Vector3(block.x, centerY(lowest + i), block.z), new Quaternion(), scale);
      tower.setMatrixAt(i, matrix);
      tower.setColorAt(i, colorOf(lowest + i));
    });
    tower.count = state.blocks.length;
    tower.instanceMatrix.needsUpdate = true;
    tower.instanceColor!.needsUpdate = true;
    place(topEdge, state.blocks.at(-1)!, state.floors, OUTLINE);
    (moving.material as MeshLambertMaterial).color.copy(colorOf(state.floors + 1));
    hint.hidden = state.floors > 0;
  }

  function moveBlock() {
    offset = offsetAt(clock.elapsedMs(), speed());
    const top = state.blocks.at(-1)!;
    const axis = axisOf(state.floors);
    const block = { ...top, [axis]: top[axis] + offset };
    place(moving, block, state.floors + 1);
    place(movingEdge, block, state.floors + 1, OUTLINE);
    if (import.meta.env.MODE !== 'test') return;
    root.dataset.offset = String(offset);
    root.dataset.floors = String(state.floors);
    root.dataset.size = `${top.w.toFixed(2)},${top.d.toFixed(2)}`;
  }

  const loop = createLoop((dt) => {
    if (over) loop.stop();
    else moveBlock();
    aimCamera(dt);
    stage.render(dt); // cuối cùng: mất context thì game bị hủy ngay trong lời gọi này
  });

  function tap(eventTime: number) {
    if (!running || over) return;
    const total = clock.elapsedMs();
    const elapsed = tapElapsed(total, performance.now(), eventTime);
    if (elapsed < DROP_GUARD_MS) return; // chạm đúp
    const result = drop(state, offsetAt(elapsed, speed()), params.tolerance);
    if (result.kind === 'miss') {
      over = true;
      ctx.onEnd({ value: state.floors, outcome: 'ended' });
      return;
    }
    state = result.state;
    clock = createClock(total - elapsed); // khối kế tiếp xuất hiện từ đúng lúc chạm
    clock.start();
    buildTower();
    moveBlock();
    ctx.onScore(state.floors);
  }

  const onPointer = (e: PointerEvent) => {
    if (e.isPrimary && e.button === 0) tap(e.timeStamp);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.code !== 'Space' && e.key !== ' ') return;
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    e.preventDefault();
    if (!e.repeat) tap(e.timeStamp);
  };

  let observer: ResizeObserver | undefined;
  const dispose = () => {
    running = false;
    loop.stop();
    observer?.disconnect();
    root.removeEventListener('pointerdown', onPointer);
    root.removeEventListener('keydown', onKey);
    stage.destroy();
    root.remove();
  };

  try {
    buildTower();
    moveBlock();
    aimCamera(0);
    stage.render(0); // có hình trong lúc đếm ngược
    // Tạo sau observer của stage nên camera.aspect đã là số mới.
    observer = new ResizeObserver(() => {
      aimCamera(0);
      // Đang dừng mà mất context thì chờ context về, không báo lỗi.
      if (!stage.renderer.getContext().isContextLost()) stage.render(0);
    });
    observer.observe(root);
    root.addEventListener('pointerdown', onPointer);
    root.addEventListener('keydown', onKey);
  } catch (error) {
    dispose();
    throw error;
  }

  return {
    getState: () => (over || state.floors === 0 ? null : { ...state, blockMs: clock.elapsedMs() }),
    pause() {
      running = false;
      loop.stop();
      clock.stop();
    },
    resume() {
      if (over) return;
      running = true;
      clock.start();
      loop.start();
    },
    destroy: dispose,
  };
}
