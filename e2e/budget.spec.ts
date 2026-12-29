import { readdir, readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { expect, test } from '@playwright/test';
import { startServer } from './static-server';

// Đọc thẳng thư mục build: cần `npm run build:all` trước.
const raw = new Set(['.woff2', '.png', '.webp', '.mp3']); // đã nén sẵn, máy chủ gửi nguyên

async function size(dir: string, path: string): Promise<number> {
  const data = await readFile(join(dir, path));
  return raw.has(extname(path)) ? data.length : gzipSync(data).length;
}

async function total(dir: string, label: string, paths: string[]): Promise<number> {
  const rows = await Promise.all(paths.map(async (file) => ({ file, byte: await size(dir, file) })));
  const sum = rows.reduce((n, r) => n + r.byte, 0);
  console.log(`\n${dir}, ${label}: ${sum} byte`);
  console.table(rows.sort((a, b) => b.byte - a.byte));
  return sum;
}

test.skip(({ browserName }) => browserName === 'webkit', 'dung lượng không phụ thuộc trình duyệt');
test.use({ viewport: { width: 390, height: 844 } });

// dist-thu có cả game đang chờ cổng, nên lộ sớm nếu vượt.
for (const dir of ['dist', 'dist-thu']) {
  test.describe(dir, () => {
    let site: Awaited<ReturnType<typeof startServer>>;
    test.beforeAll(async () => {
      site = await startServer(dir);
    });
    test.afterAll(async () => {
      await site.close();
    });

    let paths: string[];
    let foreignRequests: string[];
    test.beforeEach(async ({ page }) => {
      const found = new Set<string>();
      foreignRequests = [];
      page.on('request', (request) => {
        const url = new URL(request.url());
        if (url.protocol !== 'data:' && url.origin !== site.url) foreignRequests.push(url.href);
      });
      page.on('response', (response) => {
        const { origin, pathname } = new URL(response.url());
        if (origin === site.url && response.ok()) found.add(pathname === '/' ? 'index.html' : pathname.slice(1));
      });
      await page.goto(site.url, { waitUntil: 'networkidle' });
      await expect(page.locator('#app')).not.toBeEmpty();
      await page.evaluate(() => document.fonts.ready);
      paths = [...found];
    });

    test('trang chủ lần đầu dưới 150.000 byte', async () => {
      expect(paths.some((p) => p.endsWith('.js'))).toBe(true); // không đo nhầm trang trống
      expect(await total(dir, 'trang chủ lần đầu', paths)).toBeLessThan(150_000);
    });

    test('toàn bộ thư mục build, trừ og.png, dưới 3.000.000 byte', async () => {
      const files = (await readdir(dir, { recursive: true, withFileTypes: true }))
        .filter((e) => e.isFile() && e.name !== 'og.png')
        .map((e) => join(e.parentPath, e.name).slice(dir.length + 1).replaceAll('\\', '/'));
      expect(await total(dir, 'toàn bộ', files)).toBeLessThan(3_000_000);
    });

    test('trang chủ không gọi tên miền khác', async () => {
      expect(foreignRequests).toEqual([]);
    });
  });
}

// Game trong `candidates` và game mẫu không được vào bản chính; precache chỉ liệt kê file có trong dist.
test('dist không chứa code của game đang chờ cổng và game mẫu', async () => {
  const registry = await readFile('src/games.ts', 'utf8');
  const listed = registry.match(/const candidates[^=]*=\s*\[([^\]]*)\]/)![1]!;
  const ids = [...listed.matchAll(/\w+/g)].map(
    ([name]) => registry.match(new RegExp(`definition as ${name} \\} from '\\./games/([^/]+)/`))![1]!,
  );
  const files = (await readdir('dist', { recursive: true })).filter((f) => /\.(js|css|html)$/.test(f));
  const found: string[] = [];
  for (const file of files) {
    const text = await readFile(join('dist', file), 'utf8');
    for (const id of [...ids, 'mau'])
      if (new RegExp(`id:(["'\`])${id}\\1|\\b${id}-`).test(text)) found.push(`${file}: ${id}`);
  }
  expect(found).toEqual([]);
});
