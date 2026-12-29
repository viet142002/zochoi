import type { Page } from '@playwright/test';
import { expect, openGame, skipWithoutWebGL2, test } from './fixtures';

const root = (page: Page) => page.locator('.thap-chong-root');
const offset = async (page: Page) => Number(await root(page).getAttribute('data-offset'));

async function start(page: Page) {
  await page.goto('/');
  await skipWithoutWebGL2(page);
  await openGame(page, 'thap-chong');
  await expect(root(page)).toBeFocused();
}

// Chờ khối tới đúng vị trí rồi chạm ngay trong trang, để không phụ thuộc độ trễ của Playwright.
const dropAt = (page: Page, from: number, to: number) => page.evaluate(([a, b]) => new Promise<void>((done) => {
  const el = document.querySelector<HTMLElement>('.thap-chong-root')!;
  const tick = () => {
    const o = Number(el.dataset.offset);
    if (o < a! || o > b!) return void requestAnimationFrame(tick);
    el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, isPrimary: true, button: 0 }));
    done();
  };
  tick();
}), [from, to]);
const perfect = (page: Page) => dropAt(page, -0.16, 0); // mức Dễ, ngưỡng 0,24
const miss = (page: Page) => dropAt(page, 3.1, 3.5); // khối 3×3 nằm hẳn ngoài
const nearCenter = (page: Page) => page.waitForFunction(() =>
  Math.abs(Number(document.querySelector<HTMLElement>('.thap-chong-root')!.dataset.offset)) < 1);
const floors = (page: Page, n: number) => expect(root(page)).toHaveAttribute('data-floors', String(n));

test('thả khớp: lên một tầng, giữ nguyên cạnh', async ({ page }) => {
  await start(page);
  await perfect(page);
  await floors(page, 1);
  await expect(root(page)).toHaveAttribute('data-size', '3.00,3.00');
  await expect(page.getByTestId('hud-value')).toHaveText('1');
});

test('thả lệch khoảng 1 đơn vị: cạnh x còn từ 1,7 đến 2,3', async ({ page }) => {
  await start(page);
  await dropAt(page, -1.1, -0.9);
  await floors(page, 1);
  const [w, d] = (await root(page).getAttribute('data-size'))!.split(',').map(Number);
  expect(w).toBeGreaterThanOrEqual(1.7);
  expect(w).toBeLessThanOrEqual(2.3);
  expect(d).toBe(3);
});

test('thả trượt sau hai tầng: bảng Hết ván hiện 2 tầng và Kỷ lục mới', async ({ page }) => {
  await start(page);
  await perfect(page);
  await perfect(page);
  await miss(page);
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Hết ván');
  await expect(dialog).toContainText('2 tầng');
  await expect(dialog).toContainText('Kỷ lục mới');
});

test('chạm thật bằng page.tap và phím cách đều thả được khối', async ({ page }) => {
  await start(page);
  await nearCenter(page);
  await page.touchscreen.tap(200, 500);
  await floors(page, 1);
  await nearCenter(page);
  await page.keyboard.press('Space');
  await floors(page, 2);
});

test('chạm hai lần liền chỉ thả một khối, ván vẫn chạy', async ({ page }) => {
  await start(page);
  await perfect(page);
  await root(page).dispatchEvent('pointerdown', { isPrimary: true, button: 0 });
  await floors(page, 1);
  const before = await offset(page);
  await expect.poll(() => offset(page)).not.toBe(before);
});

test('giữ phím cách, chuột phải và ngón thứ hai không thả khối', async ({ page }) => {
  await start(page);
  await nearCenter(page);
  await root(page).dispatchEvent('keydown', { key: ' ', code: 'Space', repeat: true });
  await root(page).dispatchEvent('pointerdown', { isPrimary: true, button: 2 });
  await root(page).dispatchEvent('pointerdown', { isPrimary: false, button: 0 });
  await floors(page, 0);
});

test('trang khựng 60 ms sau khi chạm: vị trí thả theo lúc chạm', async ({ page }) => {
  await start(page);
  for (let i = 1; i <= 5; i++) {
    await page.evaluate(() => new Promise<void>((done) => {
      const el = document.querySelector<HTMLElement>('.thap-chong-root')!;
      const tick = () => {
        const o = Number(el.dataset.offset);
        if (o < -0.16 || o > 0) return void requestAnimationFrame(tick);
        const event = new PointerEvent('pointerdown', { bubbles: true, isPrimary: true, button: 0 });
        const until = performance.now() + 60; // ở mức Dễ, 60 ms là 0,12 đơn vị
        while (performance.now() < until);
        el.dispatchEvent(event);
        done();
      };
      tick();
    }));
    await floors(page, i);
    await expect(root(page)).toHaveAttribute('data-size', '3.00,3.00');
  }
});

test('tạm dừng: data-offset đứng yên 500 ms; chơi tiếp thì chạy lại từ đó', async ({ page }) => {
  await start(page);
  await page.getByRole('button', { name: 'Tạm dừng' }).click();
  const frozen = await offset(page);
  await page.waitForTimeout(500);
  expect(await offset(page)).toBe(frozen);
  // Khối đi tiếp từ chỗ cũ, không nhảy: đọc ngay ở khung đầu tiên có thay đổi.
  const next = page.evaluate((from) => new Promise<number>((done) => {
    const el = document.querySelector<HTMLElement>('.thap-chong-root')!;
    const tick = () => (Number(el.dataset.offset) === from
      ? void requestAnimationFrame(tick)
      : done(Number(el.dataset.offset)));
    tick();
  }), frozen);
  await page.getByRole('button', { name: 'Chơi tiếp' }).click();
  expect(Math.abs((await next) - frozen)).toBeLessThan(0.5);
});

test.describe('360×640', () => {
  test.use({ viewport: { width: 360, height: 640 } });

  test('360×640: canvas phủ đúng màn, gợi ý không bị che và mất sau lần thả đầu', async ({ page }) => {
    await start(page);
    const hint = page.getByText(/thả khối$/);
    await expect(hint).toBeInViewport({ ratio: 1 });
    const box = (await root(page).locator('canvas').boundingBox())!;
    expect([box.x, box.y, box.width, box.height]).toEqual([0, 0, 360, 640]);
    await perfect(page);
    await expect(hint).toBeHidden();
  });
});

const effect = (page: Page) => root(page).getAttribute('data-effect');
/** Ghi lại mọi giá trị data-effect, kể cả giá trị chỉ tồn tại vài trăm ms. */
const watchEffects = (page: Page) => page.evaluate(() => {
  const el = document.querySelector<HTMLElement>('.thap-chong-root')!;
  const seen: string[] = ((window as unknown as { effects: string[] }).effects = []);
  new MutationObserver(() => seen.push(el.dataset.effect!)).observe(el, { attributeFilter: ['data-effect'] });
});
const effects = (page: Page) => page.evaluate(() => (window as unknown as { effects: string[] }).effects);

test('khớp, cắt và trượt cho ba hiệu ứng khác nhau, rồi tự hết sau 1 giây', async ({ page }) => {
  await start(page);
  await watchEffects(page);
  await perfect(page);
  await expect.poll(() => effect(page), { timeout: 1000 }).toBe('');
  await dropAt(page, -1.1, -0.9);
  await expect.poll(() => effect(page), { timeout: 1000 }).toBe('');
  await miss(page);
  await expect.poll(() => effect(page), { timeout: 1000 }).toBe('');
  expect((await effects(page)).filter(Boolean).filter((e, i, all) => e !== all[i - 1])).toEqual(['perfect', 'cut', 'lose']);
});

test('giảm hiệu ứng: cắt khối không có mảnh rơi, chơi vẫn đúng', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await start(page);
  await watchEffects(page);
  await dropAt(page, -1.1, -0.9);
  await floors(page, 1);
  await perfect(page);
  await floors(page, 2);
  expect(await effects(page)).not.toContain('cut');
  expect(await effects(page)).toContain('perfect');
});

test('đủ 5 tầng thì vùng aria-live đọc “5 tầng”', async ({ page }) => {
  await start(page);
  for (let i = 0; i < 5; i++) await perfect(page);
  await expect(page.locator('[aria-live]')).toHaveText('5 tầng');
});

test('sau khi hết ván, vòng lặp dừng: không còn requestAnimationFrame nào được gọi sau 1 giây', async ({ page }) => {
  await start(page);
  await miss(page);
  await page.waitForTimeout(1000);
  const calls = await page.evaluate(() => new Promise<number>((done) => {
    const original = window.requestAnimationFrame;
    let n = 0;
    window.requestAnimationFrame = (cb) => {
      n++;
      return original(cb);
    };
    setTimeout(() => done(n), 500);
  }));
  expect(calls).toBe(0);
});
