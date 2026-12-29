import { defineConfig, devices } from '@playwright/test';

// Chặn service worker để file đã precache không che site.override và page.route.
const common = { locale: 'vi-VN', serviceWorkers: 'block' } as const;

export default defineConfig({
  testDir: 'e2e',
  // Trên CI, lỗi hiện thành annotation đọc được mà không cần mở log.
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  projects: [
    { name: 'chromium', use: { ...devices['Pixel 7'], ...common } },
    // Playwright chỉ hỗ trợ service worker trên Chromium.
    { name: 'webkit', use: { ...devices['iPhone 14'], ...common }, grepInvert: /@sw/ },
  ],
});
