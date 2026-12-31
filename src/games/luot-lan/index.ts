import { createLoop } from '../../core/loop';
import type { GameContext, GameInstance, GameModule } from '../../core/types';
import { PARAMS } from './difficulty';
import { en } from './en';
import { type Action, act, newRun, parseRun, speedAt, STEP, step } from './logic';
import { createLaneScene, type LaneScene } from './scene';
import { SOUNDS } from './sounds';
import './style.css';
import { vi } from './vi';

const SWIPE_PX = 24;
const FALL_S = 0.3;
const KEYS: Record<string, Action> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'jump' };

function createGame(el: HTMLElement, ctx: GameContext): GameInstance {
  const t = { vi, en }[ctx.locale];
  const params = PARAMS[ctx.difficulty];
  // Ván dở hỏng thì ném ở đây, trước khi thêm gì vào el.
  const state = ctx.savedState === undefined ? newRun(ctx.seed, params) : parseRun(ctx.savedState);
  let running = false;
  let fallAge: number | null = null; // khác null: đã đâm
  let rest = 0; // thời gian chưa đủ một bước, chỉ dùng để vẽ mượt
  let reported = Math.floor(state.distance);

  // Canvas cao 100% chỉ tính được trong khối đặt tuyệt đối, không tính trực tiếp trong el.
  const root = document.createElement('div');
  root.className = 'luot-lan-root';
  el.append(root);
  let scene: LaneScene;
  const options: Parameters<typeof createLaneScene>[1] = {
    quality: ctx.settings.quality3d,
    reducedMotion: ctx.reducedMotion,
    label: t.sceneLabel,
    onError: (error) => {
      ctx.onSave();
      ctx.onError(error);
    },
  };
  try {
    scene = createLaneScene(root, options);
  } catch (error) {
    root.remove();
    throw error;
  }

  const hint = document.createElement('p');
  hint.className = 'luot-lan-hint';
  hint.textContent = matchMedia('(pointer: coarse)').matches ? t.hintTouch : t.hintKeys;
  if (ctx.savedState === undefined) el.append(hint);

  function report() {
    const metres = Math.floor(state.distance);
    if (metres !== reported) ctx.onScore((reported = metres));
  }

  function crash() {
    fallAge = 0;
    report();
    ctx.onEnd({ value: reported, outcome: 'ended' });
    ctx.audio.play('crash');
    ctx.vibrate(60);
  }

  const loop = createLoop((dt) => {
    if (fallAge !== null) fallAge += dt;
    else {
      rest += dt;
      while (fallAge === null && rest >= STEP) {
        rest -= STEP;
        const event = step(state, params);
        if (event === 'jump') ctx.audio.play('jump');
        else if (event === 'crash') crash();
      }
      if (fallAge === null) report();
    }
    const fall = fallAge === null ? 0 : Math.min(1, fallAge / FALL_S);
    if (fall === 1) loop.stop();
    const ahead = fallAge === null ? speedAt(state.distance, params) * rest : 0;
    scene.draw(state, { ahead, dt, fall }); // cuối cùng: mất context thì game bị hủy ngay trong lời gọi này
  });

  function input(action: Action) {
    if (!running || fallAge !== null) return;
    hint.hidden = true;
    if (act(state, action) === 'jump') ctx.audio.play('jump');
  }

  const onKey = (e: KeyboardEvent) => {
    const action = KEYS[e.key];
    if (!action || e.ctrlKey || e.altKey || e.metaKey) return;
    e.preventDefault();
    if (!e.repeat) input(action);
  };

  // shortcut: không dùng core/swipe vì nó bỏ qua ngón thứ hai khi ngón đầu còn tì trên màn; gộp lại khi core theo dõi từng ngón.
  const fingers = new Map<number, { x: number; y: number }>();
  const onDown = (e: PointerEvent) => void fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  const onMove = (e: PointerEvent) => {
    const from = fingers.get(e.pointerId);
    if (!from) return;
    const dx = e.clientX - from.x;
    const dy = e.clientY - from.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) <= SWIPE_PX) return;
    fingers.delete(e.pointerId); // mỗi lần chạm một lệnh, ngay khi đi đủ xa
    if (Math.abs(dx) > Math.abs(dy)) input(dx > 0 ? 'right' : 'left');
    else if (dy < 0) input('jump');
  };
  const onUp = (e: PointerEvent) => void fingers.delete(e.pointerId);
  const listeners = {
    keydown: onKey,
    pointerdown: onDown,
    pointermove: onMove,
    pointerup: onUp,
    pointercancel: onUp,
    pointerleave: onUp, // chuột kéo ra ngoài el rồi mới nhả
  } as unknown as Record<string, EventListener>;

  const destroy = () => {
    running = false;
    loop.stop();
    for (const [type, fn] of Object.entries(listeners)) el.removeEventListener(type, fn);
    scene.destroy();
    root.remove();
    hint.remove();
  };

  try {
    void ctx.audio.load(SOUNDS);
    scene.draw(state, { ahead: 0, dt: 0, fall: 0 }); // có đường trong lúc đếm ngược
    for (const [type, fn] of Object.entries(listeners)) el.addEventListener(type, fn);
  } catch (error) {
    destroy();
    throw error;
  }

  return {
    getState: () => (fallAge !== null || state.distance < 1 ? null : structuredClone(state)),
    pause() {
      running = false;
      loop.stop();
      fingers.clear();
      if (fallAge !== null) return;
      rest = 0; // hình đứng đúng chỗ sẽ được lưu
      scene.draw(state, { ahead: 0, dt: 0, fall: 0 });
    },
    resume() {
      if (fallAge !== null) return;
      running = true;
      loop.start();
    },
    destroy,
  };
}

export const gameModule: GameModule = {
  mount: async (el, ctx) => createGame(el, ctx),
};
