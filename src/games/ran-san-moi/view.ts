import { createLoop } from '../../core/loop';
import type { GameContext, GameInstance } from '../../core/types';
import { COLORS } from './colors';
import { PARAMS } from './difficulty';
import { en } from './en';
import {
  advance, begin, CELLS, COLS, createGame, type Dir, type GameState, parseState, ROWS, scoreOf, turn,
} from './logic';
import { SOUNDS } from './sounds';
import { vi } from './vi';

const CELL = 24; // đơn vị của thế giới cho một ô
const W = COLS * CELL, H = ROWS * CELL;
const SWIPE = 24; // px
const RESUME_GRACE = 0.4; // giây nghỉ thêm trước bước đầu của ván đang chơi dở
const KEYS: Record<string, Dir> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };

export function createView(el: HTMLElement, ctx: GameContext): GameInstance {
  const t = { vi, en }[ctx.locale];
  const params = PARAMS[ctx.difficulty];
  // Ván dở hỏng thì ném ở đây, trước khi thêm gì vào el.
  const state: GameState = ctx.savedState === undefined
    ? createGame(params, ctx.seed)
    : parseState(ctx.savedState, params);
  const canvas = document.createElement('canvas');
  const g = canvas.getContext('2d')!;
  if (!g) throw new Error('ran-san-moi: không vẽ được canvas');

  const create = (className: string, parent: HTMLElement, text = '') => {
    const node = parent.appendChild(document.createElement('div'));
    node.className = className;
    node.textContent = text;
    return node;
  };
  const root = create('ran-san-moi-root', el);
  root.tabIndex = 0;
  root.setAttribute('role', 'application');
  root.setAttribute('aria-label', t.field);
  root.setAttribute('data-autofocus', '');
  const field = create('ran-san-moi-field', root);
  canvas.setAttribute('aria-hidden', 'true');
  field.append(canvas);
  const hint = create('ran-san-moi-hint', root, t.startHint);

  let running = false;
  let carry = 0;
  const queue: Dir[] = [];
  // Điểm neo của từng ngón, nên ngón tì yên không cản ngón khác.
  const fingers = new Map<number, { x: number; y: number }>();

  function updateText() {
    root.dataset.phase = state.phase;
    hint.hidden = state.phase !== 'ready';
  }

  const center = (cell: number) => [(cell % COLS) * CELL + CELL / 2, Math.floor(cell / COLS) * CELL + CELL / 2] as const;

  function square(cell: number, color: string, radius: number) {
    const [x, y] = center(cell);
    g.fillStyle = color;
    g.beginPath();
    g.roundRect(x - 10, y - 10, 20, 20, radius);
    g.fill();
  }

  function circle(x: number, y: number, r: number, color: string) {
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, r, 0, 2 * Math.PI);
    g.fill();
  }

  function draw() {
    for (let c = 0; c < CELLS; c++) {
      g.fillStyle = (Math.floor(c / COLS) + (c % COLS)) % 2 ? COLORS.field2 : COLORS.field;
      g.fillRect((c % COLS) * CELL, Math.floor(c / COLS) * CELL, CELL, CELL);
    }
    for (const rock of state.obstacles) {
      square(rock, COLORS.rock, 0);
      const [x, y] = center(rock);
      g.strokeStyle = COLORS.field;
      g.lineWidth = 2;
      g.setLineDash([]);
      g.beginPath();
      g.moveTo(x - 4, y - 4);
      g.lineTo(x + 4, y + 4);
      g.moveTo(x + 4, y - 4);
      g.lineTo(x - 4, y + 4);
      g.stroke();
    }
    if (state.food !== null) circle(...center(state.food), 8, COLORS.food);

    const { snake } = state;
    for (let i = snake.length - 1; i > 0; i--) {
      square(snake[i]!, COLORS.body, 6);
      const [x, y] = center(snake[i]!);
      const [px, py] = center(snake[i - 1]!);
      // Hai đốt ở hai mép đối diện (đi xuyên tường) thì không nối.
      if (Math.abs(x - px) + Math.abs(y - py) !== CELL) continue;
      g.fillStyle = COLORS.body;
      g.fillRect(Math.min(x, px) - (x === px ? 10 : 0), Math.min(y, py) - (y === py ? 10 : 0),
        x === px ? 20 : CELL, y === py ? 20 : CELL);
    }
    square(snake[0]!, state.phase === 'over' ? COLORS.crash : COLORS.head, 6);
    const [hx, hy] = center(snake[0]!);
    const dx = state.dir === 'left' ? -1 : state.dir === 'right' ? 1 : 0;
    const dy = state.dir === 'up' ? -1 : state.dir === 'down' ? 1 : 0;
    for (const side of [-5, 5]) circle(hx + dx * 4 + dy * side, hy + dy * 4 + dx * side, 2.5, COLORS.eye);

    // Nét đứt: đi xuyên được. Nét liền: tường.
    g.strokeStyle = COLORS.wall;
    g.lineWidth = 2;
    g.setLineDash(params.wrap ? [12, 12] : []);
    g.strokeRect(1, 1, W - 2, H - 2);
  }

  function layout() {
    const fit = Math.min(el.clientWidth / W, el.clientHeight / H);
    if (!(fit > 0)) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * fit * ratio);
    canvas.height = Math.round(H * fit * ratio);
    canvas.style.width = `${W * fit}px`;
    canvas.style.height = `${H * fit}px`;
    g.setTransform(fit * ratio, 0, 0, fit * ratio, 0, 0); // đổi cỡ canvas xóa transform
    draw();
  }

  function steer(dir: Dir) {
    if (!running) return;
    if (state.phase !== 'ready') return void turn(queue, state.dir, dir);
    begin(state, dir);
    carry = 0;
    updateText();
    draw();
  }

  const loop = createLoop((dt) => {
    const head = state.snake[0];
    const next = advance(state, queue, params, dt, carry);
    carry = next.carry;
    const { events } = next;
    if (state.snake[0] === head && !events.length) return;
    draw();
    if (!events.length) return;
    const full = events.includes('full');
    if (full || events.includes('eat')) ctx.onScore(scoreOf(state));
    if (full || events.includes('over')) {
      running = false;
      loop.stop();
      updateText();
      ctx.onEnd({ value: scoreOf(state), outcome: 'ended' });
      ctx.audio.play(full ? 'full' : 'over'); // sau onEnd
      ctx.vibrate(60);
    } else {
      ctx.audio.play('eat');
      ctx.vibrate(10);
    }
  });

  const anchor = (e: PointerEvent) => void fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  const onDown = (e: PointerEvent) => {
    if (!running || e.button !== 0) return;
    anchor(e);
    root.setPointerCapture(e.pointerId); // trượt lên thanh trên cùng vẫn kéo tiếp
  };
  const onMove = (e: PointerEvent) => {
    if (!running || !(e.buttons & 1)) return; // chuột hoặc bút lơ lửng
    const from = fingers.get(e.pointerId);
    if (!from) return anchor(e); // đặt từ trước resume()
    const dx = e.clientX - from.x, dy = e.clientY - from.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) <= SWIPE) return;
    steer(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down');
    anchor(e);
  };
  const onUp = (e: PointerEvent) => void fingers.delete(e.pointerId);
  const onKeyDown = (e: KeyboardEvent) => {
    if (!running || e.ctrlKey || e.altKey || e.metaKey) return; // Alt + mũi tên trái là lệnh quay lại
    const dir = KEYS[e.key];
    if (!dir) return;
    e.preventDefault();
    if (!e.repeat) steer(dir);
  };

  root.addEventListener('pointerdown', onDown);
  root.addEventListener('pointermove', onMove);
  root.addEventListener('pointerup', onUp);
  root.addEventListener('pointercancel', onUp);
  root.addEventListener('keydown', onKeyDown);

  void ctx.audio.load(SOUNDS);
  updateText();
  layout();
  const observer = new ResizeObserver(layout);
  observer.observe(el);

  return {
    // Ván dở luôn ở 'play' nên khung hỏi trước khi chơi lại, kể cả khi chưa đi bước nào.
    getState: () => (state.phase === 'play' ? structuredClone(state) : null),
    pause() {
      running = false;
      loop.stop();
      queue.length = 0;
      fingers.clear();
      carry = 0;
    },
    resume() {
      if (state.phase === 'over') return;
      running = true;
      if (state.phase === 'play') carry = -RESUME_GRACE; // rắn sát tường vẫn kịp rẽ
      draw();
      loop.start();
    },
    destroy() {
      running = false;
      loop.stop();
      observer.disconnect();
      root.removeEventListener('pointerdown', onDown);
      root.removeEventListener('pointermove', onMove);
      root.removeEventListener('pointerup', onUp);
      root.removeEventListener('pointercancel', onUp);
      root.removeEventListener('keydown', onKeyDown);
      canvas.width = 0; // để Safari trả bộ nhớ
      root.remove();
    },
  };
}
