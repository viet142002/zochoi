import { afterEach, expect, test, vi } from 'vitest';
import { startOffline, whenIdle } from './offline';

class Worker extends EventTarget {
  state = 'installing';
  reply: boolean | undefined = true;
  messages: string[] = [];
  postMessage(message: { type: string }, ports?: MessagePort[]) {
    this.messages.push(message.type);
    if (this.reply !== undefined) ports?.[0]?.postMessage(this.reply);
  }
  to(state: string) {
    this.state = state;
    this.dispatchEvent(new Event('statechange'));
  }
}

class Registration extends EventTarget {
  installing: Worker | null = null;
  waiting: Worker | null = null;
  active: Worker | null = null;
  update = vi.fn(async () => {});
}

function fake(o: { controller?: boolean; registration?: Registration } = {}) {
  const registration = o.registration ?? new Registration();
  const container = Object.assign(new EventTarget(), {
    controller: o.controller ? {} : null,
    register: vi.fn(async () => registration),
  });
  vi.stubGlobal('navigator', { serviceWorker: container });
  let playing = false;
  const listeners = new Set<() => void>();
  const reload = vi.fn();
  const app = {
    isPlaying: () => playing,
    onPlayingChange: (fn: () => void) => {
      listeners.add(fn);
      return () => void listeners.delete(fn);
    },
  };
  return {
    registration,
    container,
    reload,
    app,
    play(next: boolean) {
      playing = next;
      listeners.forEach((fn) => fn());
    },
    start: () => startOffline({ ...app, reload }),
    change: () => container.dispatchEvent(new Event('controllerchange')),
  };
}

const active = () => Object.assign(new Registration(), { active: new Worker() });
const tick = () => new Promise((done) => setTimeout(done, 20));

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test('không có serviceWorker thì unsupported', () => {
  vi.stubGlobal('navigator', {});
  const offline = startOffline({ isPlaying: () => false, onPlayingChange: () => () => {}, reload: () => {} });
  expect(offline.status).toBe('unsupported');
});

test('chỉ ready khi CHECK_OFFLINE trả true', async () => {
  const registration = new Registration();
  const worker = (registration.installing = new Worker());
  const offline = fake({ registration }).start();
  await tick();
  expect(offline.status).toBe('downloading');
  worker.reply = false;
  registration.active = worker;
  worker.to('activated');
  await tick();
  expect(offline.status).toBe('error');
  worker.reply = true;
  offline.retry();
  await tick();
  expect(offline.status).toBe('ready');
});

test('CHECK_OFFLINE quá 30 giây không trả lời thì error', async () => {
  vi.useFakeTimers();
  const registration = active();
  registration.active!.reply = undefined;
  const offline = fake({ registration }).start();
  await vi.advanceTimersByTimeAsync(29_000);
  expect(offline.status).toBe('downloading');
  await vi.advanceTimersByTimeAsync(1_000);
  expect(offline.status).toBe('error');
});

test('service worker đang cài thành redundant thì error; retry đăng ký lại', async () => {
  const registration = new Registration();
  const worker = (registration.installing = new Worker());
  const f = fake({ registration });
  const offline = f.start();
  await tick();
  worker.to('redundant');
  expect(offline.status).toBe('error');
  offline.retry();
  expect(f.container.register).toHaveBeenCalledTimes(2);
});

test('bản cập nhật cài hỏng không làm mất trạng thái ready', async () => {
  const registration = active();
  const offline = fake({ registration }).start();
  await tick();
  const next = (registration.installing = new Worker());
  registration.dispatchEvent(new Event('updatefound'));
  next.to('redundant');
  expect(offline.status).toBe('ready');
});

test('controllerchange lần cài đầu tiên không tải lại trang', () => {
  const f = fake();
  f.start();
  f.change();
  expect(f.reload).not.toHaveBeenCalled();
  f.change(); // bản sau đó là bản mới
  expect(f.reload).toHaveBeenCalledOnce();
});

test('controllerchange khi không chơi thì tải lại ngay', () => {
  const f = fake({ controller: true });
  f.start();
  f.change();
  expect(f.reload).toHaveBeenCalledOnce();
});

test('controllerchange khi đang chơi thì đợi đến khi hết chơi mới tải lại', () => {
  const f = fake({ controller: true });
  f.start();
  f.play(true);
  f.change();
  f.change();
  expect(f.reload).not.toHaveBeenCalled();
  f.play(false);
  f.play(true);
  f.play(false);
  expect(f.reload).toHaveBeenCalledOnce();
});

test('có worker waiting lúc mở trang thì updateReady là true', async () => {
  const registration = active();
  const waiting = (registration.waiting = new Worker());
  const offline = fake({ controller: true, registration }).start();
  await tick();
  expect(offline.updateReady).toBe(true);
  offline.applyUpdate();
  expect(waiting.messages).toEqual(['SKIP_WAITING']);
});

test('trang không được điều khiển (tải lại cứng) vẫn tải lại sau khi bấm Cập nhật', async () => {
  const registration = active();
  registration.waiting = new Worker();
  const f = fake({ registration });
  const offline = f.start();
  await tick();
  offline.applyUpdate();
  f.change();
  expect(f.reload).toHaveBeenCalledOnce();
});

test('bấm Cập nhật khi không còn worker waiting thì tải lại', async () => {
  const f = fake({ controller: true, registration: active() });
  const offline = f.start();
  await tick();
  offline.applyUpdate();
  expect(f.reload).toHaveBeenCalledOnce();
});

test('whenIdle chạy đúng một lần', () => {
  const f = fake();
  const run = vi.fn();
  f.play(true);
  whenIdle(f.app, run);
  f.play(true);
  expect(run).not.toHaveBeenCalled();
  f.play(false);
  f.play(false);
  expect(run).toHaveBeenCalledOnce();
});

test('bấm Cập nhật ngay trên màn chơi (game tải lỗi) thì tải lại, không đợi rời màn', async () => {
  const registration = active();
  registration.waiting = new Worker();
  const f = fake({ controller: true, registration });
  const offline = f.start();
  await tick();
  f.play(true);
  offline.applyUpdate();
  f.change();
  expect(f.reload).toHaveBeenCalledOnce();
});
