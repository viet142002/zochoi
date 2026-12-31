import type { Page } from '@playwright/test';
import { expect, openGame, seedSave, test } from './fixtures';

const save = { gameId: 'mau', difficulty: 'medium', saveVersion: 1, value: 3, state: { count: 3, rng: 1 }, updatedAt: 1 } as const;
const card = (page: Page) => page.getByRole('link', { name: /Game Mẫu/ });

test('chọn game, bấm Chơi, lần đầu thấy hướng dẫn, lần sau vào thẳng', async ({ page }) => {
  await page.goto('/');
  await card(page).click();
  await page.getByRole('button', { name: 'Chơi', exact: true }).click();
  await page.getByRole('button', { name: 'Đã hiểu' }).click();
  await expect(page.getByTestId('hud-pause')).toBeVisible();
  await openGame(page, 'mau');
  await expect(page.getByTestId('mau-seed')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Đã hiểu' })).toBeHidden();
});

test('màn chọn độ khó mở được hướng dẫn, Đã hiểu và Escape đều đóng', async ({ page }) => {
  await page.goto('/#/mau');
  const help = page.getByRole('dialog', { name: 'Cách chơi Game Mẫu' });
  await page.getByRole('button', { name: 'Hướng dẫn chơi' }).click();
  await expect(help.getByText('Cộng càng nhiều điểm càng tốt.')).toBeVisible();
  // Cả hai máy giả đều là màn cảm ứng.
  await expect(help.locator('caption')).toHaveText(['Chạm', 'Bàn phím, chuột']);
  await help.getByRole('button', { name: 'Đã hiểu' }).click();
  await expect(help).toBeHidden();
  await page.getByRole('button', { name: 'Hướng dẫn chơi' }).press('Enter');
  await expect(help).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(help).toBeHidden();
  await expect(page.getByRole('button', { name: 'Hướng dẫn chơi' })).toBeFocused();
});

test('độ khó lần trước được chọn sẵn', async ({ page }) => {
  await page.goto('/#/mau');
  await expect(page.getByRole('radio', { name: /^Dễ/ })).toBeChecked();
  await page.getByRole('radio', { name: /^Khó/ }).check();
  await page.getByRole('button', { name: 'Chơi', exact: true }).click();
  await expect(page).toHaveURL(/#\/mau\/choi$/);
  await page.goto('/#/mau');
  await page.reload();
  await expect(page.getByRole('radio', { name: /^Khó/ })).toBeChecked();
});

test('có ván dở: thẻ Đang chơi dở hiện đầu trang, bấm Chơi tiếp vào đúng ván', async ({ page }) => {
  await page.goto('/');
  await seedSave(page, save);
  await expect(page.getByText('Đang chơi dở')).toBeVisible();
  await page.getByRole('link', { name: 'Chơi tiếp' }).click();
  await page.getByRole('button', { name: 'Đã hiểu' }).click(); // máy này chưa xem hướng dẫn
  await expect(page.getByTestId('hud-value')).toHaveText('3');
});

test('thẻ Đang chơi dở hiện game, mức và giá trị', async ({ page }) => {
  await page.goto('/');
  await seedSave(page, save);
  const resume = page.locator('.resume');
  await expect(resume).toContainText('Đang chơi dở');
  await expect(resume).toContainText('Game Mẫu');
  await expect(resume).toContainText('Trung bình · 3 điểm');
  await resume.getByRole('link', { name: 'Chơi tiếp' }).click();
  await expect(page).toHaveURL(/#\/mau\/choi$/);
});

test('bấm Chơi ván mới khi có ván dở thì hỏi, Hủy giữ nguyên ván', async ({ page }) => {
  await page.goto('/#/mau');
  await seedSave(page, save);
  const resume = page.getByRole('button', { name: 'Chơi tiếp · Trung bình · 3 điểm' });
  const dialog = page.getByRole('dialog', { name: 'Bỏ ván đang chơi?' });
  await page.getByRole('button', { name: 'Chơi ván mới' }).click();
  await expect(dialog).toContainText('Kết quả 3 điểm sẽ được ghi');
  await expect(dialog.getByRole('button', { name: 'Hủy' })).toBeFocused();
  await dialog.getByRole('button', { name: 'Hủy' }).click();
  await expect(dialog).toBeHidden();
  await page.reload();
  await expect(resume).toBeVisible();
  await page.getByRole('button', { name: 'Chơi ván mới' }).click();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(resume).toBeVisible();
  await page.getByRole('button', { name: 'Chơi ván mới' }).click();
  await dialog.getByRole('button', { name: 'Bỏ ván' }).click();
  await expect(page).toHaveURL(/#\/mau\/choi$/);
  await page.goto('/#/mau');
  await expect(page.getByRole('button', { name: 'Chơi', exact: true })).toBeVisible();
  await expect(page.getByRole('radio', { name: /^Trung bình/ })).toBeVisible();
  await expect(page.locator('.level', { hasText: 'Trung bình' })).toContainText('3 điểm');
});

test('đổi ngôn ngữ của máy sang en-US thì hiện tiếng Anh và html lang là en', async ({ browser, site }) => {
  const context = await browser.newContext({ locale: 'en-US', baseURL: site.url });
  const page = await context.newPage();
  await page.goto('/');
  await expect(page.getByRole('link', { name: /Sample Game/ })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Records' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await context.close();
});

test('từ 900 px: điều hướng ở trên, nút VI/EN đổi ngôn ngữ', async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 800 });
  await page.goto('/');
  expect((await page.getByRole('navigation').boundingBox())!.y).toBeLessThan(100);
  await page.getByRole('button', { name: 'EN' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('link', { name: 'Records' })).toBeVisible();
});

test('màn 360 px không cuộn ngang và mọi nút, liên kết cao rộng tối thiểu 44 px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  async function check() {
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    for (const el of await page.locator('a:visible, button:visible, input:visible').all()) {
      const box = (await el.boundingBox())!;
      expect(box.width, await el.evaluate((e) => e.outerHTML)).toBeGreaterThanOrEqual(44);
      expect(box.height, await el.evaluate((e) => e.outerHTML)).toBeGreaterThanOrEqual(44);
    }
  }
  await page.goto('/');
  await seedSave(page, save);
  await expect(page.locator('.resume')).toBeVisible();
  await check();
  await page.goto('/#/mau');
  await expect(page.getByRole('radio')).toHaveCount(3);
  await check();
  await page.getByRole('button', { name: 'Hướng dẫn chơi' }).click();
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'Mục tiêu' })).toBeVisible();
  await check();
});

test('đi hết trang chủ bằng phím Tab và Enter', async ({ page, browserName }) => {
  // WebKit ngoài macOS không đưa Tab qua liên kết; Safari chỉ đưa khi kèm Option.
  test.skip(browserName === 'webkit' && process.platform !== 'darwin');
  const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab';
  await page.goto('/');
  const links = [
    // Bộ test chặn service worker nên web báo lỗi offline, kèm nút Thử lại đứng trước thanh điều hướng.
    page.getByRole('button', { name: 'Thử lại' }),
    page.getByRole('link', { name: 'Chơi', exact: true }),
    page.getByRole('link', { name: 'Kỷ lục' }),
    page.getByRole('link', { name: 'Cài đặt' }),
    // Đủ 6 game thì trang chủ có hàng lọc.
    page.getByRole('button', { name: 'Tất cả' }),
    page.getByRole('button', { name: '2D' }),
    page.getByRole('button', { name: '3D' }),
    page.locator('a.card[href="#/gop-so"]'), // game thật đứng trước game mẫu
    page.locator('a.card[href="#/do-min"]'),
    page.locator('a.card[href="#/thap-chong"]'),
    page.locator('a.card[href="#/co-caro"]'),
    page.locator('a.card[href="#/sudoku"]'),
    page.locator('a.card[href="#/pha-gach"]'),
    page.locator('a.card[href="#/luot-lan"]'),
    page.locator('a.card[href="#/bi-me-cung"]'),
    page.locator('a.card[href="#/ran-san-moi"]'),
    card(page),
  ];
  await expect(card(page)).toBeVisible();
  await expect(links[0]!).toBeVisible();
  for (const link of links) {
    await page.keyboard.press(tab);
    await expect(link).toBeFocused();
  }
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Game Mẫu' })).toBeVisible();
});

test('không mở được IndexedDB thì trang chủ báo kỷ lục không được lưu', async ({ page }) => {
  await page.addInitScript(() => {
    indexedDB.open = () => {
      throw new Error('bị chặn');
    };
  });
  await page.goto('/');
  await expect(page.getByText('Kỷ lục sẽ không được lưu')).toBeVisible();
});
