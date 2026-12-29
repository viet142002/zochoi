import { defineConfig, loadEnv } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname);
  const icon = (file: string, size: number, purpose = 'any') => ({
    src: `/icons/${env.VITE_VARIANT}/${file}`, sizes: `${size}x${size}`, type: 'image/png', purpose,
  });
  return {
    appType: 'mpa', // vite preview trả 404 cho file thiếu, giống Cloudflare
    oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } },
    build: {
      target: ['safari16.4', 'chrome111'],
      assetsInlineLimit: 0, // không nhúng bìa vào JS
      chunkSizeWarningLimit: 600, // Three.js là một chunk riêng, khoảng 545 kB
      rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'three', test: /node_modules[\\/]three[\\/]/ }] } } },
    },
    plugins: [
      VitePWA({
        strategies: 'injectManifest',
        srcDir: 'src',
        filename: 'sw.ts',
        injectRegister: false, // core/offline.ts tự đăng ký
        injectManifest: {
          globPatterns: ['**/*.{js,css,html,woff2,svg,png,webp,json,mp3}'],
          globIgnores: ['og.png'],
        },
        manifest: {
          name: env.VITE_APP_NAME,
          short_name: env.VITE_APP_NAME,
          lang: 'vi',
          start_url: '/',
          display: 'standalone',
          orientation: 'portrait',
          background_color: '#EDF2F9',
          theme_color: '#EDF2F9',
          icons: [icon('192.png', 192), icon('512.png', 512), icon('maskable-512.png', 512, 'maskable')],
        },
      }),
    ],
  };
});
