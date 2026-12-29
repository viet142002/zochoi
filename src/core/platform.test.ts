import { afterEach, expect, test, vi } from 'vitest';
import { detectPlatform, installPrompt, requestPersist, type Platform } from './platform';

const IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36';
const detect = (userAgent: string, maxTouchPoints = 5, standaloneMatch = false) =>
  detectPlatform({ userAgent, maxTouchPoints, standaloneMatch });
const plain = { standalone: false, ios: false, safari: false, inApp: false };

test.each<[string, string, number, Partial<Platform>]>([
  ['Safari iPhone', `${IOS} Version/17.5 Mobile/15E148 Safari/604.1`, 5, { ios: true, safari: true }],
  ['Chrome iPhone', `${IOS} CriOS/126.0.6478.54 Mobile/15E148 Safari/604.1`, 5, { ios: true, safari: true }],
  ['iPad báo là Macintosh', MAC, 5, { ios: true, safari: true }],
  ['Safari Mac', MAC, 0, { safari: true }],
  ['Chrome Android', ANDROID, 5, {}],
  ['Zalo iOS', `${IOS} Mobile/15E148 Zalo iOS/561 ZaloTheme/light ZaloLanguage/vn`, 5, { ios: true, safari: true, inApp: true }],
  ['Zalo Android', `${ANDROID} Zalo android/12100708 ZaloTheme/light ZaloLanguage/vi`, 5, { inApp: true }],
  ['Messenger iOS', `${IOS} Mobile/15E148 [FBAN/MessengerForiOS;FBAV/465.0.0.40.108;FBDV/iPhone14,5]`, 5, { ios: true, safari: true, inApp: true }],
  ['Messenger Android', `${ANDROID} [FB_IAB/Orca-Android;FBAV/465.0.0.40.108;]`, 5, { inApp: true }],
])('detectPlatform: %s', (_name, userAgent, touch, expected) => {
  expect(detect(userAgent, touch)).toEqual({ ...plain, ...expected });
});

test('detectPlatform: standalone lấy từ display-mode', () => {
  expect(detect(ANDROID, 5, true).standalone).toBe(true);
});

function stubPersist() {
  const persist = vi.fn(() => Promise.resolve(true));
  vi.stubGlobal('navigator', { storage: { persist } });
  return persist;
}
afterEach(() => vi.unstubAllGlobals());

test('standalone lúc mở: gọi persist', () => {
  const persist = stubPersist();
  requestPersist({ standalone: true, ios: true, safari: true, inApp: false }, 'start');
  expect(persist).toHaveBeenCalledOnce();
});

test('trình duyệt không phải Safari sau kỷ lục đầu tiên: gọi persist', () => {
  const persist = stubPersist();
  requestPersist(plain, 'first-record');
  expect(persist).toHaveBeenCalledOnce();
});

test('Safari chưa cài: không bao giờ gọi; mở trang trên Chrome: không gọi', () => {
  const persist = stubPersist();
  const safari = { ...plain, ios: true, safari: true };
  requestPersist(safari, 'start');
  requestPersist(safari, 'first-record');
  requestPersist(plain, 'start');
  expect(persist).not.toHaveBeenCalled();
});

test('máy không có navigator.storage: không ném lỗi', () => {
  vi.stubGlobal('navigator', {});
  expect(() => requestPersist(plain, 'first-record')).not.toThrow();
});

test('installPrompt: giữ sự kiện, prompt một lần, báo người nghe', async () => {
  const prompt = vi.fn(() => Promise.resolve());
  const changed = vi.fn();
  const stop = installPrompt.subscribe(changed);
  expect(installPrompt.available()).toBe(false);
  const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt });
  window.dispatchEvent(event);
  expect(event.defaultPrevented).toBe(true);
  expect(installPrompt.available()).toBe(true);
  await installPrompt.show();
  await installPrompt.show();
  expect(prompt).toHaveBeenCalledOnce();
  expect(installPrompt.available()).toBe(false);
  expect(changed).toHaveBeenCalledTimes(2);
  stop();
});
