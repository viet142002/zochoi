import type { Page } from '@playwright/test';
import { expect, openGame, seed, test } from './fixtures';

const IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36';
const record = { gameId: 'mau', difficulty: 'easy', best: 12, achievedAt: 1, plays: 1, wins: 0, currentStreak: 0 } as const;
const backup = JSON.stringify({ app: 'zochoi', dataVersion: 1, exportedAt: 1, records: [record], saves: [], settings: {} });

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
const result = (page: Page) => page.getByRole('dialog', { name: 'Hết ván' });
const hint = (page: Page) => page.getByRole('link', { name: 'Xem cách cài' });
const steps = (page: Page) => page.getByRole('listitem');

async function finish(page: Page) {
  await openGame(page, 'mau');
  await button(page, '+1').click();
  await button(page, 'Kết thúc').click();
  await expect(result(page)).toBeVisible();
}

const installed = (page: Page) =>
  page.addInitScript(() => {
    const real = window.matchMedia.bind(window);
    window.matchMedia = (q) =>
      q === '(display-mode: standalone)' ? ({ ...real('all'), matches: true } as MediaQueryList) : real(q);
  });

test.describe('iPhone', () => {
  test.use({ userAgent: IOS });

  test('iPhone: sau ván đầu tiên có gợi ý cài; Để sau thì không hiện lại', async ({ page }) => {
    await finish(page);
    await expect(result(page)).toContainText('Web đã cài không bị vậy');
    await expect(hint(page)).toBeVisible();
    await button(page, 'Để sau').click();
    await expect(hint(page)).toBeHidden();
    await page.reload();
    await finish(page);
    await expect(hint(page)).toBeHidden();
    // Thẻ trong Cài đặt vẫn còn.
    await page.goto('/#/cai-dat');
    await hint(page).click();
    await expect(page).toHaveURL(/#\/cai-web$/);
  });

  test('gợi ý trong bảng kết quả mở màn cài, quay lại không vào ván mới', async ({ page }) => {
    await finish(page);
    await hint(page).click();
    await expect(page.getByRole('heading', { name: 'Cài ra màn hình chính' })).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(/#\/mau$/);
  });

  test('iPhone đã có kỷ lục: màn cài có đủ bước xuất, thêm, mở, nhập, và nút Xuất chạy tại chỗ', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, 'canShare', { configurable: true, value: undefined }));
    await page.goto('/#/cai-web');
    await seed(page, 'records', record);
    await expect(steps(page)).toContainText([
      'Xuất dữ liệu để mang kỷ lục', 'Thêm vào MH chính', 'Sẵn sàng offline', 'nhập file đã xuất',
    ]);
    const downloading = page.waitForEvent('download');
    await button(page, 'Xuất dữ liệu').click();
    expect((await downloading).suggestedFilename()).toMatch(/^zochoi-.*\.json$/);
    await expect(page).toHaveURL(/#\/cai-web$/);
  });

  test('iPhone chưa có kỷ lục: không có bước xuất và nhập', async ({ page }) => {
    await page.goto('/#/cai-web');
    await expect(steps(page)).toContainText(['Thêm vào MH chính', 'Sẵn sàng offline']);
    await expect(steps(page)).toHaveCount(2);
    await expect(button(page, 'Xuất dữ liệu')).toBeHidden();
  });

  test('đã cài và còn trống trên iPhone: trang chủ hiện “Đã chơi trên Safari? Nhập dữ liệu”, nhập xong thì dòng này mất', async ({ page }) => {
    await installed(page);
    await page.goto('/#/');
    const line = button(page, 'Đã chơi trên Safari? Nhập dữ liệu');
    await expect(line).toBeVisible();
    await page.locator('input[type=file]').setInputFiles({ name: 'a.json', mimeType: 'application/json', buffer: Buffer.from(backup) });
    await expect(line).toBeHidden();
    await expect(page.getByText('12 điểm')).toHaveCount(0); // chưa chọn mức nào nên thẻ không hiện kỷ lục
    await page.goto('/#/ky-luc');
    await expect(page.getByText('12 điểm')).toBeVisible();
    await page.goto('/#/cai-dat');
    await expect(page.getByRole('heading', { name: 'Cài đặt' })).toBeVisible();
    await expect(hint(page)).toBeHidden();
  });
});

test.describe('Android', () => {
  test.use({ userAgent: ANDROID });

  test('Android có beforeinstallprompt: nút Cài gọi prompt', async ({ page }) => {
    await page.goto('/#/cai-web');
    await expect(page.getByText('Cài web để mở nhanh từ màn hình chính.')).toBeVisible();
    await expect(steps(page)).toContainText(['Mở menu của trình duyệt', 'Sẵn sàng offline']);
    await page.evaluate(() => {
      const event = new Event('beforeinstallprompt', { cancelable: true });
      Object.assign(event, { prompt: async () => void ((window as { prompted?: boolean }).prompted = true) });
      dispatchEvent(event);
    });
    await button(page, /^Cài$/).click();
    expect(await page.evaluate(() => (window as { prompted?: boolean }).prompted)).toBe(true);
    await expect(button(page, /^Cài$/)).toBeHidden();
  });
});

test.describe('Zalo', () => {
  test.use({ userAgent: `${ANDROID} Zalo android/12100708` });

  test('trong Zalo: trang chủ hiện “Mở bằng Safari hoặc Chrome để lưu kỷ lục” và không gợi ý cài', async ({ page }) => {
    await page.goto('/#/');
    await expect(page.getByText('Mở bằng Safari hoặc Chrome để lưu kỷ lục')).toBeVisible();
    await finish(page);
    await expect(hint(page)).toBeHidden();
  });
});
