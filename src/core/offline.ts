export type OfflineStatus = 'unsupported' | 'downloading' | 'ready' | 'error';
export interface OfflineService {
  readonly status: OfflineStatus;
  readonly updateReady: boolean;
  subscribe(fn: () => void): () => void;
  retry(): void; // đăng ký lại hoặc kiểm và tải bù file thiếu
  applyUpdate(): void; // kích hoạt bản mới; trang tự tải lại
}

interface Playing {
  isPlaying(): boolean;
  onPlayingChange(fn: () => void): () => void;
}

/** Chạy `run` ngay, hoặc khi hết chơi: không tải lại trang giữa ván. */
export function whenIdle(o: Playing, run: () => void): void {
  if (!o.isPlaying()) return run();
  const off = o.onPlayingChange(() => {
    if (o.isPlaying()) return;
    off();
    run();
  });
}

export function startOffline(o: Playing & { reload(): void }): OfflineService {
  const container: ServiceWorkerContainer | undefined = navigator.serviceWorker;
  const listeners = new Set<() => void>();
  let status: OfflineStatus = container ? 'downloading' : 'unsupported';
  let registration: ServiceWorkerRegistration | undefined;
  // Lần cài đầu, clients.claim() cũng phát controllerchange: không phải bản mới.
  let controlled = !!container?.controller;
  let updating = false; // người chơi đã bấm Cập nhật
  let reloading = false;

  const notify = () => listeners.forEach((fn) => fn());
  const set = (next: OfflineStatus) => {
    status = next;
    notify();
  };

  function check() {
    const worker = registration?.active;
    if (!worker) return;
    const { port1, port2 } = new MessageChannel();
    const done = (ok: boolean) => {
      clearTimeout(timer);
      port1.close();
      set(ok ? 'ready' : 'error');
    };
    const timer = setTimeout(() => done(false), 30_000);
    port1.onmessage = (event) => done(event.data === true);
    worker.postMessage({ type: 'CHECK_OFFLINE' }, [port2]);
  }

  function watch(target: ServiceWorkerRegistration, worker: ServiceWorker | null) {
    worker?.addEventListener('statechange', () => {
      if (worker.state === 'activated') check();
      // Bản cập nhật cài hỏng thì bản đang chạy vẫn chơi offline được.
      else if (worker.state === 'redundant' && !target.active) set('error');
      else notify();
    });
  }

  async function register() {
    set('downloading');
    try {
      const next = await container!.register('/sw.js');
      registration = next;
      next.addEventListener('updatefound', () => watch(next, next.installing));
      // updatefound có thể đã phát trước khi kịp nghe.
      watch(next, next.installing);
      watch(next, next.waiting);
      notify();
      check();
    } catch {
      set('error');
    }
  }

  if (container) {
    container.addEventListener('controllerchange', () => {
      if (!controlled && !updating) {
        controlled = true;
        return;
      }
      if (reloading) return;
      reloading = true;
      // Người chơi tự bấm (bảng kết quả, màn lỗi) thì không đợi rời màn chơi.
      if (updating) o.reload();
      else whenIdle(o, o.reload);
    });
    // Web đã cài trên iPhone có thể mở nhiều ngày.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') registration?.update().catch(() => {});
    });
    if (document.readyState === 'complete') void register();
    else addEventListener('load', () => void register(), { once: true });
  }

  return {
    get status() {
      return status;
    },
    get updateReady() {
      return !!(registration?.waiting && registration.active);
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => void listeners.delete(fn);
    },
    retry() {
      if (!container) return;
      if (!registration?.active) return void register();
      set('downloading');
      registration.update().catch(() => {});
      check();
    },
    applyUpdate() {
      updating = true;
      const waiting = registration?.waiting;
      if (waiting) waiting.postMessage({ type: 'SKIP_WAITING' });
      else o.reload(); // tab khác đã kích hoạt bản mới
    },
  };
}
