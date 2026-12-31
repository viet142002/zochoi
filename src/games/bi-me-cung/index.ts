import { createClock } from '../../core/clock';
import { createLoop } from '../../core/loop';
import { createRng } from '../../core/rng';
import type { GameContext, GameInstance, GameModule } from '../../core/types';
import { createControl } from './control';
import { en } from './en';
import { advance, type Game, newGame, restore, serialize } from './logic';
import { createScene } from './scene';
import { SOUNDS } from './sounds';
import './style.css';
import { createTilt, tiltAvailable, type TiltResult } from './tilt';
import { vi } from './vi';

type Choice = 'tilt' | 'drag';
type TestWindow = Window & { __biMeCung?: Game };

const HIT_GAP_MS = 100;
const SCORE_GAP_MS = 250;
const NOTICE_MS = 6000;

function createGame(el: HTMLElement, ctx: GameContext): GameInstance {
  const t = { vi, en }[ctx.locale];
  // Ván dở hỏng thì ném ở đây, trước khi thêm gì vào el.
  const saved = ctx.savedState === undefined ? undefined : restore(ctx.savedState);
  const rng = createRng(ctx.seed);
  const game = saved?.game ?? newGame(ctx.difficulty, rng);
  const rngState = saved?.rng ?? rng.state();
  const clock = createClock(saved?.elapsedMs ?? 0);

  const stored = (ctx.gameData.get() as { control?: unknown } | undefined)?.control;
  let choice: Choice | undefined = stored === 'tilt' || stored === 'drag' ? stored : undefined;
  let tiltOn = false; // nghiêng đang là cách điều khiển
  let wanted = false; // khung muốn ván chạy
  let running = false;
  let started = saved !== undefined; // ván dở vẫn được giữ trong lúc đếm ngược hoặc chờ chọn
  let done = false;
  let destroyed = false;
  let ticket = 0; // chỉ lời gọi enable() mới nhất có tác dụng
  let reported = clock.elapsedMs();
  let lastHit = -Infinity;
  let noticeTimer: ReturnType<typeof setTimeout> | undefined;

  const make = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text = '') => {
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = text;
    return node;
  };
  const button = (text: string, style: 'primary' | 'secondary', onClick: () => void) => {
    const node = make('button', `btn btn-${style}`, text);
    node.type = 'button';
    node.onclick = onClick;
    return node;
  };

  const view = make('div', 'bi-me-cung-scene');
  const frame = make('div', 'bi-me-cung-frame');
  const notice = make('p', 'bi-me-cung-notice');
  const bar = make('div', 'bi-me-cung-bar');
  const panel = make('div', 'bi-me-cung-panel');
  const title = make('h2', '', t.chooseTitle);
  title.id = 'bi-me-cung-choose';
  panel.setAttribute('role', 'group');
  panel.setAttribute('aria-labelledby', title.id);
  notice.hidden = panel.hidden = true;

  const recenter = button(t.recenter, 'secondary', () => {
    el.focus();
    tilt.recenter();
  });
  const toggle = button('', 'secondary', () => {
    el.focus();
    if (!tiltOn) return enableTilt(false);
    ticket++;
    useDrag();
  });
  const pickTilt = button(t.chooseTilt, 'primary', () => enableTilt(false)); // enable() phải nằm ngay trong click
  const pickDrag = button(t.chooseDrag, 'secondary', () => {
    ticket++;
    useDrag();
    begin();
  });
  panel.append(title, pickTilt, pickDrag);
  bar.append(recenter, toggle);
  el.append(view, frame);

  let scene: ReturnType<typeof createScene>;
  try {
    scene = createScene(view, frame, {
      game,
      quality: ctx.settings.quality3d,
      reducedMotion: ctx.reducedMotion,
      label: t.board(game.maze.size, game.maze.holes.length),
      onError: (error) => {
        ctx.onSave();
        ctx.onError(error);
      },
    });
  } catch (error) {
    view.remove();
    frame.remove();
    throw error;
  }
  el.append(notice, bar, panel);
  const control = createControl(el);
  const tilt = createTilt();

  function sync() {
    bar.hidden = !panel.hidden || !tiltAvailable();
    recenter.hidden = !tiltOn;
    toggle.textContent = tiltOn ? t.useDrag : t.useTilt;
  }
  function showNotice(text: string) {
    clearTimeout(noticeTimer);
    notice.textContent = text;
    notice.hidden = !text;
    if (!text) return;
    ctx.announce(text);
    noticeTimer = setTimeout(() => (notice.hidden = true), NOTICE_MS);
  }
  function showPanel() {
    panel.hidden = false;
    pickTilt.dataset.autofocus = '';
    sync();
    pickTilt.focus();
  }
  function hidePanel() {
    if (panel.hidden) return;
    panel.hidden = true;
    delete pickTilt.dataset.autofocus;
    el.focus();
  }

  function choose(next: Choice) {
    choice = next;
    ctx.gameData.set({ control: next });
  }
  function useDrag() {
    choose('drag');
    tiltOn = false;
    tilt.stop();
    showNotice('');
    hidePanel();
    sync();
  }
  function onTilt(result: TiltResult, mayAsk: boolean) {
    if (result === 'silent' && !wanted) return; // tạm dừng trước khi có số liệu: chưa kết luận được gì
    if (result === 'gesture' && mayAsk) return showPanel(); // iPhone cần một lần chạm mới
    if (result === 'ok') {
      choose('tilt');
      tiltOn = true;
      showNotice('');
      hidePanel();
      sync();
      if (running) tilt.start();
    } else {
      useDrag();
      showNotice(result === 'silent' ? t.silent : t.denied);
    }
    begin();
  }
  function enableTilt(mayAsk: boolean) {
    const mine = ++ticket;
    void tilt.enable().then((result) => {
      if (mine === ticket && !destroyed) onTilt(result, mayAsk);
    });
  }

  function finish() {
    done = true;
    running = false;
    loop.stop();
    clock.stop();
    tilt.stop();
    control.clear();
    ctx.onEnd({ value: Math.floor(clock.elapsedMs()), outcome: 'won' });
    ctx.audio.play('win');
  }

  const loop = createLoop((dt) => {
    const input = control.input() ?? (tiltOn ? tilt.input() : { x: 0, y: 0 });
    for (const event of advance(game, input, dt)) {
      if (event.type === 'hit') {
        const now = performance.now();
        if (now - lastHit < HIT_GAP_MS) continue;
        lastHit = now;
        ctx.audio.play('hit');
        ctx.vibrate(10);
      } else if (event.type === 'fell') {
        ctx.audio.play('fall');
        ctx.vibrate(60);
        ctx.announce(t.fell);
      } else if (event.type === 'won') finish();
    }
    if (!done) {
      const ms = clock.elapsedMs();
      if (ms - reported >= SCORE_GAP_MS) ctx.onScore(Math.floor((reported = ms)));
    }
    scene.render(input, dt); // cuối cùng: mất context thì game bị hủy ngay trong lời gọi này
  });

  function begin() {
    if (!wanted || running || done) return;
    running = started = true;
    clock.start();
    if (tiltOn) tilt.start();
    loop.start();
  }

  const destroy = () => {
    destroyed = true;
    wanted = running = false;
    loop.stop();
    clock.stop();
    clearTimeout(noticeTimer);
    tilt.destroy();
    control.destroy();
    scene.destroy();
    for (const node of [view, frame, notice, bar, panel]) node.remove();
    if (import.meta.env.MODE === 'test' && (window as TestWindow).__biMeCung === game) delete (window as TestWindow).__biMeCung;
  };

  sync();
  void ctx.audio.load(SOUNDS);
  if (import.meta.env.MODE === 'test') (window as TestWindow).__biMeCung = game;

  return {
    getState: () => (!started || done ? null : serialize(game, clock.elapsedMs(), rngState)),
    pause() {
      wanted = running = false;
      loop.stop();
      clock.stop();
      tilt.stop();
      control.clear();
    },
    resume() {
      if (done || running) return;
      wanted = true;
      if (!panel.hidden) return; // đang chờ người chơi chọn
      if (!tiltAvailable() || choice === 'drag') {
        tiltOn = false;
        sync();
        begin();
      } else if (choice === 'tilt') enableTilt(true);
      else showPanel();
    },
    destroy,
  };
}

export const gameModule: GameModule = {
  mount: async (el, ctx) => createGame(el, ctx),
};
