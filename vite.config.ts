import { defineConfig } from 'vite';

export default defineConfig({
  appType: 'mpa', // vite preview trả 404 cho file thiếu, giống Cloudflare
  oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } },
  build: { target: ['safari16.4', 'chrome111'], assetsInlineLimit: 0 }, // không nhúng bìa vào JS
});
