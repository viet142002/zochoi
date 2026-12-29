export interface Platform { standalone: boolean; ios: boolean; safari: boolean; inApp: boolean }

export function detectPlatform(o: { userAgent: string; maxTouchPoints: number; standaloneMatch: boolean }): Platform {
  const ua = o.userAgent;
  // iPadOS báo là Macintosh; Mac thật không có màn cảm ứng.
  const ios = /iPhone|iPad|iPod/.test(ua) || (ua.includes('Macintosh') && o.maxTouchPoints > 1);
  return {
    standalone: o.standaloneMatch,
    ios,
    // Mọi trình duyệt trên iOS đều là WebKit.
    safari: ios || (/Version\/.*Safari/.test(ua) && !/Chrome|Chromium|Android/.test(ua)),
    inApp: /Zalo|FBAN|FBAV/.test(ua),
  };
}

export const currentPlatform = (): Platform =>
  detectPlatform({
    userAgent: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints,
    standaloneMatch: matchMedia('(display-mode: standalone)').matches,
  });

/** Xin trình duyệt đừng tự xóa dữ liệu. Không chờ kết quả: trình duyệt tự quyết. */
export function requestPersist(p: Platform, moment: 'start' | 'first-record'): void {
  if (moment === 'start' ? p.standalone : !p.safari) void navigator.storage?.persist?.().catch(() => {});
}

type PromptEvent = Event & { prompt(): Promise<unknown> };
let deferred: PromptEvent | null = null;
const listeners = new Set<() => void>();
function keep(event: PromptEvent | null): void {
  deferred = event;
  listeners.forEach((fn) => fn());
}
// Đăng ký lúc nạp module: Chrome bắn sự kiện sớm và không bắn lại.
addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  keep(e as PromptEvent);
});
addEventListener('appinstalled', () => keep(null));

export const installPrompt = {
  available: (): boolean => deferred !== null,
  async show(): Promise<void> {
    const event = deferred;
    if (!event) return;
    keep(null); // mỗi sự kiện chỉ gọi prompt được một lần
    await event.prompt();
  },
  subscribe(fn: () => void): () => void {
    listeners.add(fn);
    return () => void listeners.delete(fn);
  },
};
