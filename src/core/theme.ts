import type { Settings } from './types';

// Bản sao để script trong index.html đọc được trước khi IndexedDB mở; đổi tên thì đổi cả ở đó.
const KEY = 'zochoi-theme';
let device: MediaQueryList | undefined;

export function applyTheme(theme: Settings['theme']): void {
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // bị chặn lưu trữ: chỉ mất phần chống chớp màu
  }
  const query = (device ??= matchMedia('(prefers-color-scheme: dark)'));
  const paint = () => {
    const root = document.documentElement;
    root.dataset.theme = theme === 'system' ? (query.matches ? 'dark' : 'light') : theme;
    const bg = getComputedStyle(root).getPropertyValue('--bg').trim();
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg);
  };
  query.onchange = theme === 'system' ? paint : null;
  paint();
}
