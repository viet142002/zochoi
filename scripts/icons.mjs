// Vẽ icon và ảnh xem trước bằng font của web. Chạy: node scripts/icons.mjs
import { mkdir, readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const faces = await Promise.all(
  ['latin', 'vietnamese'].map(async (set) => {
    const font = await readFile(`src/assets/fonts/bricolage-${set}.woff2`);
    return `@font-face{font-family:b-${set};font-weight:200 800;src:url(data:font/woff2;base64,${font.toString('base64')})}`;
  }),
);
const browser = await chromium.launch();
const page = await browser.newPage();

async function shot(path, width, height, style, body) {
  await page.setViewportSize({ width, height });
  await page.setContent(`<style>${faces.join('')}
    body{margin:0;width:${width}px;height:${height}px;display:flex;flex-direction:column;align-items:center;
    justify-content:center;font-family:b-latin,b-vietnamese;font-weight:800;line-height:1.1;${style}}</style>${body}`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path });
}

const variants = { chinh: ['#3867FF', '#FFFFFF', ''], thu: ['#FFC53D', '#16203A', 'thử'] };
for (const [name, [background, color, tag]] of Object.entries(variants)) {
  await mkdir(`public/icons/${name}`, { recursive: true });
  for (const [file, size, scale] of [['192', 192, 1], ['512', 512, 1], ['maskable-512', 512, 0.6], ['apple-180', 180, 1]]) {
    const u = size * scale;
    await shot(
      `public/icons/${name}/${file}.png`, size, size, `background:${background};color:${color}`,
      `<div style="font-size:${u * 0.5}px">Zô</div>${tag && `<div style="font-size:${u * 0.2}px">${tag}</div>`}`,
    );
  }
}
// Đổi thành "8 game nhỏ, chơi được khi mất mạng" khi đủ 8 game (cả og:description trong index.html).
await shot(
  'public/og.png', 1200, 630, 'background:#3867FF;color:#FFFFFF;gap:24px',
  '<div style="font-size:160px">Zô Chơi</div><div style="font-size:48px">Game nhỏ, chơi được khi mất mạng</div>',
);
await browser.close();
