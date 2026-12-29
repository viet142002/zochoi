/// <reference lib="webworker" />
import { cacheNames, clientsClaim } from 'workbox-core';
import {
  cleanupOutdatedCaches, createHandlerBoundToURL, getCacheKeyForURL, precacheAndRoute,
} from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';

declare const self: ServiceWorkerGlobalScope & { __WB_MANIFEST: (string | { url: string })[] };

const manifest = self.__WB_MANIFEST;
clientsClaim(); // trang mở lần đầu cũng chơi offline được mà không cần tải lại
cleanupOutdatedCaches();
precacheAndRoute(manifest);
registerRoute(new NavigationRoute(createHandlerBoundToURL('/index.html'))); // Zalo, Messenger gắn thêm ?tham-số

/** Đủ file precache chưa; thiếu thì tải bù. */
async function complete(): Promise<boolean> {
  await self.clients.claim(); // "sẵn sàng" chỉ đúng khi trang đang hỏi đã được điều khiển
  const cache = await caches.open(cacheNames.precache);
  const missing: { url: string; key: string }[] = [];
  for (const entry of manifest) {
    const url = typeof entry === 'string' ? entry : entry.url;
    const key = getCacheKeyForURL(url)!;
    if (!(await cache.match(key))) missing.push({ url, key });
  }
  if (!missing.length) return true;
  // Máy chủ đã có bản mới thì file tải về không thuộc bản này: không ghi đè, để bản mới lo.
  await self.registration.update();
  if (self.registration.installing || self.registration.waiting) return false;
  for (const { url, key } of missing) {
    let response = await fetch(url, { cache: 'reload' });
    if (!response.ok) return false;
    // Cloudflare chuyển /index.html sang /; trình duyệt từ chối response đã chuyển hướng cho navigation.
    if (response.redirected) response = new Response(await response.blob(), response);
    await cache.put(key, response);
  }
  return true;
}

self.addEventListener('message', (event) => {
  const type = (event.data as { type?: string } | null)?.type;
  if (type === 'SKIP_WAITING') void self.skipWaiting();
  if (type === 'CHECK_OFFLINE') {
    event.waitUntil(complete().catch(() => false).then((ok) => event.ports[0]?.postMessage(ok)));
  }
});
