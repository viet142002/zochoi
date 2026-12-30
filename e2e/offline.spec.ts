import { readdirSync, readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { expect, openGame, test } from './fixtures';

test.use({ serviceWorkers: 'allow' });

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const ready = (page: Page) => expect(page.getByText('Sẵn sàng offline')).toBeVisible();
const value = (page: Page) => page.getByTestId('hud-value');
// waitForFunction coi Promise là giá trị đúng nên trả về ngay; kiểm bất đồng bộ phải poll.
const eventually = (page: Page, check: () => Promise<boolean>) => expect.poll(() => page.evaluate(check)).toBe(true);

async function gameIds(page: Page): Promise<string[]> {
  await expect(page.locator('a.card').first()).toBeVisible();
  return page.locator('a.card').evaluateAll((links) => links.map((a) => a.getAttribute('href')!.slice(2)));
}

async function playEveryGame(page: Page) {
  for (const id of await gameIds(page)) {
    await openGame(page, id);
    await expect(page.getByTestId('stage')).not.toBeEmpty();
    await expect(page.getByRole('alert')).toBeHidden();
    await page.goto('/#/');
  }
}

/** Bản phát hành mới: sw.js đổi nội dung. */
function release(site: { override(path: string, body: string): void }) {
  site.override('/sw.js', `${readFileSync('dist-test/sw.js', 'utf8')}\n//v2`);
}
const checkForUpdate = (page: Page) =>
  page.evaluate(async () => void (await (await navigator.serviceWorker.getRegistration())!.update()));

test('mở lần đầu, chờ Sẵn sàng offline, tắt mạng, tải lại, chơi được mọi game trong GAMES @sw', async ({ page, context }) => {
  await page.goto('/');
  await ready(page);
  await context.setOffline(true);
  await page.reload();
  await ready(page);
  await playEveryGame(page);
});

test('mất mạng ngay ở lần mở đầu, sau khi thấy Sẵn sàng offline, vẫn vào được game @sw', async ({ page, context }) => {
  await page.goto('/');
  await ready(page);
  await context.setOffline(true); // không tải lại trang
  const id = (await gameIds(page)).find((g) => g === 'mau');
  await page.locator(`a.card[href="#/${id}"]`).click();
  await button(page, 'Chơi').click();
  await button(page, 'Đã hiểu').click();
  await expect(button(page, '+1')).toBeVisible();
});

test('mở /?utm=x khi mất mạng vẫn vào được @sw', async ({ page, context }) => {
  await page.goto('/');
  await ready(page);
  await context.setOffline(true);
  await page.goto('/?utm=x');
  await ready(page);
});

test('một file không tải được thì không bao giờ hiện Sẵn sàng offline @sw', async ({ page, site }) => {
  const chunk = readdirSync('dist-test/assets').find((f) => /^mau-.*\.js$/.test(f))!;
  site.override(`/assets/${chunk}`, null);
  await page.goto('/');
  await expect(page.getByText('Chưa tải xong để chơi offline')).toBeVisible();
  await button(page, 'Thử lại').click();
  await expect(page.getByText('Chưa tải xong để chơi offline')).toBeVisible();
  await expect(page.getByText('Sẵn sàng offline')).toBeHidden();
});

test('file bị xóa khỏi cache được tải bù khi mở lại @sw', async ({ page, context }) => {
  await page.goto('/');
  await ready(page);
  const removed = await page.evaluate(async () => {
    const cache = await caches.open((await caches.keys()).find((k) => k.includes('precache'))!);
    const keys = (await cache.keys()).filter((r) => r.url.includes('/index.html') || r.url.endsWith('.js'));
    await Promise.all(keys.map((k) => cache.delete(k)));
    return keys.length;
  });
  expect(removed).toBeGreaterThan(1);
  await page.reload();
  await ready(page);
  await context.setOffline(true);
  await page.reload();
  await ready(page);
  await playEveryGame(page);
});

test('hai tab: tab A cập nhật ở trang chủ, tab B đang chơi không bị cắt, rời ván thì tải lại và ván dở còn @sw', async ({ page, context, site }) => {
  await page.goto('/');
  await ready(page);
  const b = await context.newPage();
  await openGame(b, 'mau');
  await button(b, '+1').click();
  await b.evaluate(() => ((window as { marker?: boolean }).marker = true));
  const marked = () => b.evaluate(() => !!(window as { marker?: boolean }).marker);

  release(site);
  await checkForUpdate(page);
  await expect(page.getByText('Có bản mới')).toBeVisible();
  await expect(b.getByText('Có bản mới')).toBeHidden();
  await page.evaluate(() => ((window as { marker?: boolean }).marker = true));
  await button(page, 'Cập nhật').click();
  await page.waitForFunction(() => !(window as { marker?: boolean }).marker);
  await expect(page.getByText('Có bản mới')).toBeHidden();
  await ready(page);

  await button(b, '+1').click();
  await expect(value(b)).toHaveText('2');
  expect(await marked()).toBe(true);

  await button(b, 'Tạm dừng').click();
  await button(b, 'Trang chủ').click();
  await b.waitForFunction(() => !(window as { marker?: boolean }).marker);
  await b.getByRole('link', { name: 'Chơi tiếp' }).click();
  await expect(value(b)).toHaveText('2');
});

test('không hỏi cập nhật giữa ván, hỏi ở bảng kết quả @sw', async ({ page, site }) => {
  await page.goto('/');
  await ready(page);
  await openGame(page, 'mau');
  release(site);
  await checkForUpdate(page);
  await eventually(page, async () => !!(await navigator.serviceWorker.getRegistration())?.waiting);
  await button(page, '+1').click();
  await expect(page.getByText('Có bản mới')).toBeHidden();
  await button(page, 'Kết thúc').click();
  await expect(page.getByRole('dialog', { name: 'Hết ván' }).getByText('Có bản mới')).toBeVisible();
  await page.evaluate(() => ((window as { marker?: boolean }).marker = true));
  await button(page, 'Cập nhật').click();
  await page.waitForFunction(() => !(window as { marker?: boolean }).marker);
  // Không tự vào ván mới sau khi tải lại.
  await expect(page).toHaveURL(/#\/mau$/);
  await expect(button(page, 'Chơi')).toBeVisible();
});

test('tab khác cập nhật khi đang ở bảng kết quả: bảng không mất, rời màn mới tải lại @sw', async ({ page, context, site }) => {
  await page.goto('/');
  await ready(page);
  const b = await context.newPage();
  await openGame(b, 'mau');
  await button(b, '+1').click();
  await button(b, 'Kết thúc').click();
  const sheet = b.getByRole('dialog', { name: 'Hết ván' });
  await expect(sheet).toBeVisible();
  await b.evaluate(() => ((window as { marker?: boolean }).marker = true));
  const marked = () => b.evaluate(() => !!(window as { marker?: boolean }).marker);

  release(site);
  await checkForUpdate(page);
  await button(page, 'Cập nhật').click();
  await eventually(b, async () => {
    const r = (await navigator.serviceWorker.getRegistration())!;
    return !r.waiting && !r.installing && r.active?.state === 'activated';
  });
  await b.waitForTimeout(500);
  expect(await marked()).toBe(true);
  await expect(sheet).toBeVisible();

  await button(b, 'Trang chủ').click();
  await b.waitForFunction(() => !(window as { marker?: boolean }).marker);
  await expect(b).toHaveURL(/#\/$/);
});

test('game tải lỗi khi có bản mới đang chờ: Tải lại thì kích hoạt bản mới, không lặp @sw', async ({ page, site }) => {
  const chunk = readdirSync('dist-test/assets').find((f) => /^mau-.*\.js$/.test(f))!;
  await page.goto('/');
  await ready(page);
  release(site);
  await checkForUpdate(page);
  await eventually(page, async () => !!(await navigator.serviceWorker.getRegistration())?.waiting);
  site.override(`/assets/${chunk}`, null);
  await page.evaluate(async (chunk) => {
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      for (const r of await cache.keys()) if (r.url.includes(chunk)) await cache.delete(r);
    }
  }, chunk);
  await openGame(page, 'mau');
  await expect(page.getByText('Có bản mới, hãy tải lại')).toBeVisible();
  expect(await page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())!.waiting)).toBe(true);
  await page.evaluate(() => ((window as { marker?: boolean }).marker = true));
  await button(page, 'Tải lại').click();
  await page.waitForFunction(() => !(window as { marker?: boolean }).marker);
  await eventually(page, async () => !(await navigator.serviceWorker.getRegistration())!.waiting);
});
