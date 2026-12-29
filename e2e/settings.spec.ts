import { readFile } from 'node:fs/promises';
import type { Page } from '@playwright/test';
import { expect, seed, test } from './fixtures';

const record = { gameId: 'mau', difficulty: 'easy', best: 12, achievedAt: 1, plays: 1, wins: 0, currentStreak: 0 } as const;
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
const card = (page: Page) => page.getByRole('listitem').filter({ hasText: 'Game Mẫu' });
const pick = (page: Page, data: string) =>
  page.locator('input[type=file]').setInputFiles({ name: 'a.json', mimeType: 'application/json', buffer: Buffer.from(data) });
const backup = JSON.stringify({ app: 'zochoi', dataVersion: 1, exportedAt: 1, records: [record], saves: [], settings: {} });

test.beforeEach(async ({ page }) => {
  // Không mở bảng chia sẻ của hệ điều hành: luôn đi đường tải file.
  await page.addInitScript(() => Object.defineProperty(navigator, 'canShare', { configurable: true, value: undefined }));
});

async function withRecord(page: Page, hash: string) {
  await page.goto(`/#/${hash}`);
  await seed(page, 'records', record);
}

async function exportFile(page: Page) {
  const downloading = page.waitForEvent('download');
  await button(page, /^Xuất dữ liệu/).first().click();
  return downloading;
}

test('chỉ hiện game đã chơi, ba mức cạnh nhau, có đơn vị; mức chưa có hiện gạch và nhãn đầy đủ cho trình đọc', async ({ page }) => {
  await page.goto('/#/ky-luc');
  await expect(page.getByText('Chưa có kỷ lục nào. Chơi một ván để bắt đầu.')).toBeVisible();
  await expect(card(page)).toBeHidden();
  await seed(page, 'records', record);
  await expect(card(page).locator('dt')).toHaveText(['Dễ', 'Trung bình', 'Khó']);
  await expect(card(page).locator('dd')).toHaveText(['12 điểm', '–', '–']);
  const tops = await card(page).locator('dd').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().top));
  expect(new Set(tops).size).toBe(1);
});

test('đổi ngôn ngữ đổi chữ ngay, không tải lại, và còn nguyên sau khi tải lại', async ({ page }) => {
  await page.goto('/#/cai-dat');
  await page.evaluate(() => ((window as { mark?: number }).mark = 1));
  await page.getByRole('radio', { name: 'English' }).check();
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  expect(await page.evaluate(() => (window as { mark?: number }).mark)).toBe(1);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
  await expect(page.getByRole('radio', { name: 'English' })).toBeChecked();
});

test('đổi giao diện Tối áp dụng ngay và còn nguyên sau khi tải lại', async ({ page }) => {
  await page.goto('/#/cai-dat');
  await page.getByRole('radio', { name: 'Tối' }).check();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.getByRole('radio', { name: 'Tối' })).toBeChecked();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('công tắc âm thanh còn nguyên sau khi tải lại', async ({ page }) => {
  await page.goto('/#/cai-dat');
  const sound = page.getByRole('switch', { name: 'Âm thanh' });
  await expect(sound).toBeChecked();
  await sound.uncheck();
  await page.reload();
  await expect(sound).not.toBeChecked();
});

test('xuất dữ liệu tải về file zochoi-*.json và hiện ngày sao lưu', async ({ page }) => {
  await withRecord(page, 'cai-dat');
  await expect(page.getByText('Sao lưu gần nhất')).toBeHidden();
  const download = await exportFile(page);
  expect(download.suggestedFilename()).toMatch(/^zochoi-\d{4}-\d{2}-\d{2}\.json$/);
  await expect(page.getByText(/Sao lưu gần nhất: \d/)).toBeVisible();
});

test('đang xuất thì nút bị khóa; người chơi hủy chia sẻ thì không ghi ngày sao lưu', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true });
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: () => new Promise((_, reject) => {
        (window as { cancel?(): void }).cancel = () => reject(new DOMException('', 'AbortError'));
      }),
    });
  });
  await page.goto('/#/cai-dat');
  const out = button(page, /^Xuất dữ liệu/);
  await out.click();
  await expect(out).toBeDisabled();
  await page.evaluate(() => (window as { cancel?(): void }).cancel!());
  await expect(out).toBeEnabled();
  await expect(page.getByText('Sao lưu gần nhất')).toBeHidden();
});

test('xuất, xóa toàn bộ kỷ lục có hỏi, nhập lại thì kỷ lục trở về', async ({ page }) => {
  await withRecord(page, 'cai-dat');
  const file = await readFile(await (await exportFile(page)).path(), 'utf8');
  const dialog = page.getByRole('dialog', { name: 'Xóa toàn bộ kỷ lục?' });
  await button(page, 'Xóa toàn bộ kỷ lục').click();
  await dialog.getByRole('button', { name: 'Hủy' }).click();
  await button(page, 'Xóa toàn bộ kỷ lục').click();
  const downloading = page.waitForEvent('download');
  await dialog.getByRole('button', { name: 'Xuất dữ liệu' }).click();
  await downloading;
  await dialog.getByRole('button', { name: 'Xóa kỷ lục' }).click();
  await expect(page.getByText('Đã xóa kỷ lục.')).toBeVisible();
  await page.goto('/#/ky-luc');
  await page.reload();
  await expect(page.getByText('Chưa có kỷ lục nào')).toBeVisible();
  await page.goto('/#/cai-dat');
  await pick(page, file);
  await expect(page.getByText('Đã nhập dữ liệu.')).toBeVisible();
  await page.goto('/#/ky-luc');
  await page.reload();
  await expect(card(page).locator('dd')).toHaveText(['12 điểm', '–', '–']);
});

test('nhập file hỏng báo lỗi và không đổi kỷ lục', async ({ page }) => {
  await withRecord(page, 'cai-dat');
  await pick(page, '{hỏng');
  await expect(page.getByText('File không đúng. Không có gì thay đổi.')).toBeVisible();
  await page.goto('/#/ky-luc');
  await expect(card(page).locator('dd')).toHaveText(['12 điểm', '–', '–']);
});

test('chọn cùng một file hai lần liền vẫn chạy', async ({ page }) => {
  await page.goto('/#/cai-dat');
  await pick(page, backup);
  await expect(page.getByText('Đã nhập dữ liệu.')).toBeVisible();
  // Giá trị đã xóa thì chọn lại đúng file đó vẫn phát change.
  await expect(page.locator('input[type=file]')).toHaveValue('');
  await pick(page, backup);
  await expect(page.getByText('Đã nhập dữ liệu.')).toBeVisible();
});

test('file nhập đổi giao diện và ngôn ngữ chưa từng chọn thì áp dụng ngay', async ({ page }) => {
  await page.goto('/#/cai-dat');
  await pick(page, JSON.stringify({ ...JSON.parse(backup), settings: { theme: 'dark', locale: 'en' } }));
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
});

test('không ghi được xuống máy thì nhập và xóa không báo thành công', async ({ page }) => {
  await withRecord(page, 'cai-dat');
  await page.evaluate(() => {
    IDBObjectStore.prototype.put = IDBObjectStore.prototype.clear = () => {
      throw new Error('hết chỗ');
    };
  });
  await button(page, 'Xóa toàn bộ kỷ lục').click();
  await button(page, 'Xóa kỷ lục').click();
  await expect(page.getByText('Chưa xóa được.')).toBeVisible();
  await expect(page.getByText('Đã xóa kỷ lục.')).toBeHidden();
  await pick(page, backup);
  await expect(page.getByText('không lưu được vào máy')).toBeVisible();
});

test('không có navigator.vibrate thì không có dòng Rung khi chạm', async ({ page }) => {
  await page.addInitScript(() => delete (Navigator.prototype as { vibrate?: unknown }).vibrate);
  await page.goto('/#/cai-dat');
  await expect(page.getByRole('switch', { name: 'Âm thanh' })).toBeVisible();
  await expect(page.getByText('Rung khi chạm')).toBeHidden();
  await expect(page.getByText('Chất lượng 3D')).toBeVisible(); // bản test đã có game 3D
});

test('màn Kỷ lục và Cài đặt rộng 360 px không cuộn ngang, vùng chạm tối thiểu 44 px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await withRecord(page, 'ky-luc');
  for (const hash of ['ky-luc', 'cai-dat']) {
    await page.goto(`/#/${hash}`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    for (const el of await page.locator('a:visible, button:visible, input:visible').all()) {
      const box = (await el.boundingBox())!;
      expect(box.width, await el.evaluate((e) => e.outerHTML)).toBeGreaterThanOrEqual(44);
      expect(box.height, await el.evaluate((e) => e.outerHTML)).toBeGreaterThanOrEqual(44);
    }
  }
});
