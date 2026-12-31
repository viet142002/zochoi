import { createLoop } from '../../core/loop';
import type { GameContext, GameInstance } from '../../core/types';
import { PARAMS } from './difficulty';
import { en } from './en';
import {
  advance, BALL_R, BRICK_H, BRICK_W, brickRect, COLS, createGame, type GameState, H, isFresh, launch, movePaddle,
  PADDLE_H, PADDLE_Y, parseState, STEP, type StepEvent, W,
} from './logic';
import { createProbe } from './probe';
import { SOUNDS } from './sounds';
import { vi } from './vi';

const STATUS_H = 32;
const KEY_SPEED = 500; // đơn vị/giây
const FADE_S = 0.15;
const FIELD = '#16203A';
const PADDLE = '#8FD3FF';
const BALL = '#FFFFFF';
const ROW_COLORS = ['#FF6B57', '#FFC53D', '#19A974'];

export function createView(el: HTMLElement, ctx: GameContext): GameInstance {
  const t = { vi, en }[ctx.locale];
  const params = PARAMS[ctx.difficulty];
  // Ván dở hỏng thì ném ở đây, trước khi thêm gì vào el.
  const state: GameState = ctx.savedState === undefined
    ? createGame(params, ctx.seed)
    : parseState(ctx.savedState, params);
  const canvas = document.createElement('canvas');
  const g = canvas.getContext('2d')!;
  if (!g) throw new Error('pha-gach: không vẽ được canvas');

  const create = (tag: string, className: string, parent: HTMLElement, text = '') => {
    const node = parent.appendChild(document.createElement(tag));
    node.className = className;
    node.textContent = text;
    return node;
  };
  const root = create('div', 'pha-gach-root', el);
  root.tabIndex = 0;
  root.setAttribute('role', 'application');
  root.setAttribute('aria-label', t.field);
  root.setAttribute('data-autofocus', '');
  const status = create('div', 'pha-gach-status', root);
  const lives = create('span', 'pha-gach-lives', status);
  const boardLabel = create('span', 'pha-gach-board', status);
  const field = create('div', 'pha-gach-field', root);
  canvas.setAttribute('aria-hidden', 'true');
  field.append(canvas);
  const hint = create('div', 'pha-gach-hint', field);
  const hintTitle = create('strong', 'pha-gach-title', hint);
  create('span', 'pha-gach-launch', hint, t.launchHint);

  let running = false;
  let scale = 1; // px CSS cho một đơn vị của thế giới
  let carry = 0;
  let drawn = { x: state.ball.x, y: state.ball.y };
  let fades: { i: number; age: number }[] = [];
  const keys = new Set<string>();
  // Mỗi ngón đang đặt trên màn kéo theo quãng đi của riêng nó, nên ngón tì yên không cản ngón khác.
  const fingers = new Map<number, { lastX: number; canLaunch: boolean }>();

  const probe = import.meta.env.MODE !== 'production' && new URLSearchParams(location.search).has('fps')
    ? createProbe(root) : null;

  function updateText() {
    root.dataset.phase = state.phase;
    lives.textContent = t.lives(state.lives);
    boardLabel.textContent = hintTitle.textContent = t.board(state.board);
    hint.hidden = state.phase !== 'serve';
  }

  function brick(i: number, alpha: number) {
    const { x, y } = brickRect(i);
    g.globalAlpha = alpha;
    g.fillStyle = ROW_COLORS[Math.floor(i / COLS) % ROW_COLORS.length]!;
    g.beginPath();
    g.roundRect(x, y, BRICK_W, BRICK_H, 3);
    g.fill();
  }

  function draw() {
    g.globalAlpha = 1;
    g.fillStyle = FIELD;
    g.fillRect(0, 0, W, H);
    state.bricks.forEach((on, i) => on && brick(i, 1));
    for (const f of fades) brick(f.i, 1 - f.age / FADE_S);
    g.globalAlpha = 1;
    g.fillStyle = PADDLE;
    g.beginPath();
    g.roundRect(state.paddleX - params.paddleW / 2, PADDLE_Y, params.paddleW, PADDLE_H, PADDLE_H / 2);
    g.fill();
    const ball = state.phase === 'play' ? drawn : state.ball;
    g.fillStyle = BALL;
    g.beginPath();
    g.arc(ball.x, ball.y, BALL_R, 0, 2 * Math.PI);
    g.fill();
  }

  function layout() {
    const fit = Math.min(el.clientWidth / W, (el.clientHeight - STATUS_H) / H);
    if (!(fit > 0)) return;
    scale = fit;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * scale * ratio);
    canvas.height = Math.round(H * scale * ratio);
    canvas.style.width = `${W * scale}px`;
    canvas.style.height = `${H * scale}px`;
    g.setTransform(scale * ratio, 0, 0, scale * ratio, 0, 0); // đổi cỡ canvas xóa transform
    draw();
  }

  /** Bóng về thanh đỡ hoặc vừa thả: ngón đang đặt sẵn không được thả bóng nữa. */
  const disarm = () => fingers.forEach((f) => (f.canLaunch = false));

  function serve() {
    if (state.phase !== 'serve') return;
    launch(state, params);
    carry = 0;
    drawn = { x: state.ball.x, y: state.ball.y };
    disarm();
    updateText();
  }

  function handle(events: StepEvent[]) {
    if (!events.length) return;
    const sounds = new Set<keyof typeof SOUNDS>(); // mỗi âm tối đa một lần mỗi khung
    for (const event of events) {
      if (typeof event === 'object') {
        sounds.add('brick');
        if (!ctx.reducedMotion) fades.push({ i: event.brick, age: 0 });
      } else sounds.add(event === 'over' ? 'lost' : event);
    }
    if (sounds.has('brick')) ctx.onScore(state.score);
    if (events.includes('over')) {
      running = false;
      loop.stop();
      ctx.onEnd({ value: state.score, outcome: 'ended' });
      ctx.vibrate(60);
    } else if (events.includes('lost')) {
      disarm();
      ctx.announce(t.lost(state.lives));
      ctx.vibrate(60);
    } else if (events.includes('board')) {
      disarm();
      fades = []; // gạch mới đã nằm đúng chỗ đó
      ctx.announce(t.nextBoard(state.board));
    }
    sounds.forEach((name) => ctx.audio.play(name)); // sau onEnd
    updateText();
  }

  const loop = createLoop((dt) => {
    const started = probe ? performance.now() : 0;
    const dir = +keys.has('ArrowRight') - +keys.has('ArrowLeft');
    if (dir) movePaddle(state, params, state.paddleX + dir * KEY_SPEED * dt);
    for (const f of fades) f.age += dt;
    fades = fades.filter((f) => f.age < FADE_S);
    const next = advance(state, params, dt, carry);
    carry = next.carry;
    const k = carry / STEP;
    drawn = {
      x: next.prev.x + (state.ball.x - next.prev.x) * k,
      y: next.prev.y + (state.ball.y - next.prev.y) * k,
    };
    handle(next.events);
    draw();
    probe?.frame(dt, performance.now() - started);
  });

  const toPointer = (clientX: number) =>
    movePaddle(state, params, (clientX - canvas.getBoundingClientRect().left) / scale);

  const onDown = (e: PointerEvent) => {
    if (!running || e.button !== 0) return;
    if (e.pointerType === 'mouse') toPointer(e.clientX);
    fingers.set(e.pointerId, { lastX: e.clientX, canLaunch: state.phase === 'serve' });
    root.setPointerCapture(e.pointerId); // trượt lên thanh trên cùng vẫn kéo tiếp
  };
  const onMove = (e: PointerEvent) => {
    if (!running) return;
    if (e.pointerType === 'mouse') return toPointer(e.clientX);
    if (!e.buttons) return; // bút lơ lửng
    const finger = fingers.get(e.pointerId);
    if (!finger) return void fingers.set(e.pointerId, { lastX: e.clientX, canLaunch: false }); // đặt từ trước resume()
    movePaddle(state, params, state.paddleX + (e.clientX - finger.lastX) / scale);
    finger.lastX = e.clientX;
  };
  const onUp = (e: PointerEvent) => {
    const finger = fingers.get(e.pointerId);
    fingers.delete(e.pointerId);
    if (running && finger?.canLaunch) serve();
  };
  const onCancel = (e: PointerEvent) => void fingers.delete(e.pointerId);
  const onKeyDown = (e: KeyboardEvent) => {
    if (!running || e.ctrlKey || e.altKey || e.metaKey) return; // Alt + mũi tên trái là lệnh quay lại
    const space = e.code === 'Space' || e.key === ' ';
    if (!space && e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    if (!space) keys.add(e.key);
    else if (!e.repeat) serve();
  };
  const onKeyUp = (e: KeyboardEvent) => void keys.delete(e.key);
  const onBlur = () => keys.clear();

  root.addEventListener('pointerdown', onDown);
  root.addEventListener('pointermove', onMove);
  root.addEventListener('pointerup', onUp);
  root.addEventListener('pointercancel', onCancel);
  root.addEventListener('keydown', onKeyDown);
  root.addEventListener('keyup', onKeyUp);
  root.addEventListener('blur', onBlur);

  void ctx.audio.load(SOUNDS);
  updateText();
  layout();
  const observer = new ResizeObserver(layout);
  observer.observe(el);

  return {
    getState: () => (state.phase === 'over' || isFresh(state, params) ? null : structuredClone(state)),
    pause() {
      running = false;
      loop.stop();
      keys.clear();
      fingers.clear();
    },
    resume() {
      if (state.phase === 'over') return;
      running = true;
      loop.start();
    },
    destroy() {
      running = false;
      loop.stop();
      observer.disconnect();
      root.removeEventListener('pointerdown', onDown);
      root.removeEventListener('pointermove', onMove);
      root.removeEventListener('pointerup', onUp);
      root.removeEventListener('pointercancel', onCancel);
      root.removeEventListener('keydown', onKeyDown);
      root.removeEventListener('keyup', onKeyUp);
      root.removeEventListener('blur', onBlur);
      canvas.width = 0; // để Safari trả bộ nhớ
      root.remove();
    },
  };
}
