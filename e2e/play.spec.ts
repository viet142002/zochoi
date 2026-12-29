import { readdirSync, readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { expect, openGame, seed, seedSave, test } from './fixtures';

const value = (page: Page) => page.getByTestId('hud-value');
const best = (page: Page) => page.getByTestId('hud-best');
const menu = (page: Page) => page.getByRole('dialog', { name: 'Tạm dừng' });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const result = (page: Page) => page.getByRole('dialog', { name: 'Hết ván' });

async function start(page: Page, points = 0) {
  await openGame(page, 'mau');
  await expect(button(page, '+1')).toBeFocused();
  for (let i = 0; i < points; i++) await button(page, '+1').click();
  await expect(value(page)).toHaveText(String(points));
}

test('chơi, tạm dừng bằng Escape, chơi tiếp, ván còn đúng', async ({ page }) => {
  await start(page, 2);
  await page.keyboard.press('Escape');
  await expect(menu(page)).toBeVisible();
  await expect(menu(page)).toContainText('Ván này đã được lưu.');
  await button(page, 'Chơi tiếp').click();
  await expect(menu(page)).toBeHidden();
  await button(page, '+1').click();
  await expect(value(page)).toHaveText('3');
});

test('Escape trong menu tạm dừng là Chơi tiếp', async ({ page }) => {
  await start(page, 1);
  for (let i = 0; i < 3; i++) {
    await button(page, 'Tạm dừng').click();
    await expect(menu(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(menu(page)).toBeHidden();
  }
  await expect(button(page, '+1')).toBeFocused();
});

test('khi menu mở, phím cách không tới game', async ({ page }) => {
  await start(page, 1);
  await page.keyboard.press('Escape');
  await expect(menu(page)).toBeVisible();
  await page.keyboard.press('Space'); // trúng nút Chơi tiếp đang focus
  await expect(menu(page)).toBeHidden();
  await expect(value(page)).toHaveText('1');
});

test('sau khi chơi tiếp, phím cách tới game mà không cần chạm', async ({ page }) => {
  await start(page);
  await page.keyboard.press('Escape');
  await expect(menu(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(button(page, '+1')).toBeFocused();
  await page.keyboard.press('Space');
  await expect(value(page)).toHaveText('1');
});

test('nút quay lại của trình duyệt mở menu tạm dừng; bấm lần nữa mới rời màn chơi', async ({ page }) => {
  await start(page, 1);
  await page.goBack();
  await expect(menu(page)).toBeVisible();
  await expect(page).toHaveURL(/#\/mau\/choi$/);
  await page.goBack();
  await expect(page).toHaveURL(/#\/mau$/);
  await expect(page.getByRole('button', { name: /^Chơi tiếp · Dễ · 1 điểm$/ })).toBeVisible();
});

test('trang bị ẩn thì ván được lưu và menu tạm dừng đang mở', async ({ page }) => {
  await start(page, 2);
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(menu(page)).toBeVisible();
  await page.reload();
  await expect(value(page)).toHaveText('2');
});

test('tải lại trang giữa ván thì vào lại đúng ván', async ({ page }) => {
  await start(page, 3);
  const seed = await page.getByTestId('mau-seed').textContent();
  await page.reload();
  await expect(value(page)).toHaveText('3');
  await button(page, '+1').click();
  await expect(value(page)).toHaveText('4');
  await expect(page.getByTestId('mau-seed')).toHaveText(seed!); // cùng ?seed= trên địa chỉ
});

test('tải lại giữa ván rồi Chơi lại từ đầu ngay: hộp hỏi và kỷ lục dùng đúng giá trị của ván cũ', async ({ page }) => {
  await start(page, 3);
  await page.reload();
  await expect(value(page)).toHaveText('3');
  await button(page, 'Tạm dừng').click();
  await button(page, 'Chơi lại từ đầu').click();
  await expect(page.getByRole('dialog', { name: 'Bỏ ván đang chơi?' })).toContainText('Kết quả 3 điểm sẽ được ghi');
  await button(page, 'Bỏ ván').click();
  await expect(value(page)).toHaveText('0');
  await expect(best(page)).toHaveText('3 điểm');
});

test('Chơi lại từ đầu hỏi và nói rõ kết quả; đồng ý thì số ván tăng 1', async ({ page }) => {
  await start(page, 2);
  await button(page, 'Tạm dừng').click();
  await button(page, 'Chơi lại từ đầu').click();
  const confirm = page.getByRole('dialog', { name: 'Bỏ ván đang chơi?' });
  await expect(confirm).toContainText('Kết quả 2 điểm sẽ được ghi như ván đã kết thúc.');
  await page.keyboard.press('Escape');
  await expect(confirm).toBeHidden();
  await expect(menu(page)).toBeVisible();
  await button(page, 'Chơi lại từ đầu').click();
  await button(page, 'Bỏ ván').click();
  await expect(value(page)).toHaveText('0');
  await expect(button(page, '+1')).toBeFocused();
  await button(page, 'Kết thúc').click();
  await expect(result(page)).toContainText('Số ván đã chơi: 2');
});

test('Chơi lại từ đầu khi chưa có nước nào thì không hỏi', async ({ page }) => {
  await start(page);
  await button(page, 'Tạm dừng').click();
  await button(page, 'Chơi lại từ đầu').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(button(page, '+1')).toBeFocused();
});

test('kết thúc ván: hiện Kỷ lục mới, kỷ lục cũ, số ván; Chơi lại vào ván mới', async ({ page }) => {
  await start(page, 2);
  await button(page, 'Kết thúc').click();
  await expect(result(page)).toContainText('Kỷ lục mới');
  await expect(result(page)).not.toContainText('Kỷ lục cũ');
  await button(page, 'Chơi lại').click();
  await expect(value(page)).toHaveText('0');
  for (let i = 0; i < 3; i++) await button(page, '+1').click();
  await button(page, 'Kết thúc').click();
  await expect(page.getByTestId('result-value')).toHaveText('3 điểm');
  await expect(result(page)).toContainText('Kỷ lục mới');
  await expect(result(page)).toContainText('Kỷ lục cũ: 2 điểm');
  await expect(result(page)).toContainText('Số ván đã chơi: 2');
  await expect(result(page)).toContainText('Dễ');
  await button(page, 'Đổi độ khó').click();
  await expect(page).toHaveURL(/#\/mau$/);
  await expect(button(page, 'Chơi')).toBeVisible(); // không còn ván dở
});

test('bảng kết quả nhận focus và được trình đọc màn hình đọc', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await start(page, 1);
  await button(page, 'Kết thúc').click();
  await expect(result(page)).toBeFocused();
  await expect(result(page)).toHaveAccessibleDescription(/1 điểm/);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(result(page)).toBeVisible();
  await button(page, 'Trang chủ').click();
  await expect(page).toHaveURL(/#\/$/);
});

test('xoay ngang 844x390 thì tạm dừng và nhắc xoay dọc; xoay lại thì thấy menu tạm dừng', async ({ page }) => {
  await start(page, 1);
  const portrait = page.viewportSize()!;
  const rotate = page.getByRole('dialog', { name: 'Hãy xoay dọc điện thoại' });
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(rotate).toBeVisible();
  await page.setViewportSize(portrait);
  await expect(rotate).toBeHidden();
  await expect(menu(page)).toBeVisible();
  await expect(value(page)).toHaveText('1');
});

test('vào ván khi máy đang nằm ngang thì ván đứng yên chờ', async ({ page }) => {
  await start(page, 1);
  const portrait = page.viewportSize()!;
  await page.setViewportSize({ width: 844, height: 390 });
  await page.reload();
  await expect(page.getByRole('dialog', { name: 'Hãy xoay dọc điện thoại' })).toBeVisible();
  await page.setViewportSize(portrait);
  await expect(menu(page)).toBeVisible();
});

test('Báo lỗi hiện màn lỗi có Thử lại và Bỏ ván này', async ({ page }) => {
  await start(page, 2);
  await button(page, 'Báo lỗi').click();
  await expect(page.getByText('Game gặp lỗi.')).toBeVisible();
  await button(page, 'Thử lại').click();
  await expect(value(page)).toHaveText('2');
  await expect(button(page, '+1')).toBeFocused();
  await button(page, 'Báo lỗi').click();
  await button(page, 'Bỏ ván này').click();
  await expect(value(page)).toHaveText('0');
  await expect(best(page)).toHaveText('2 điểm'); // onAbandon 'record'
});

test('chunk của game trả 404 thì hiện “Có bản mới, hãy tải lại”', async ({ page, site }) => {
  const chunk = readdirSync('dist-test/assets').find(
    (f) => f.endsWith('.js') && readFileSync(`dist-test/assets/${f}`, 'utf8').includes('mau-seed'),
  );
  site.override(`/assets/${chunk}`, null);
  await openGame(page, 'mau');
  await expect(page.getByText('Có bản mới, hãy tải lại')).toBeVisible();
  await expect(button(page, 'Tải lại')).toBeVisible();
});

test('ván dở bản cũ không mở được thì báo, đóng được', async ({ page }) => {
  await start(page);
  await page.goto('/');
  await seedSave(page, { gameId: 'mau', difficulty: 'easy', saveVersion: 0, value: 4, state: {}, updatedAt: 1 });
  await page.getByRole('link', { name: 'Chơi tiếp' }).click();
  const notice = page.getByText('Ván dở từ bản cũ không mở được nên đã được kết thúc.');
  await expect(notice).toBeVisible();
  await expect(value(page)).toHaveText('0');
  await button(page, 'Đóng').click();
  await expect(notice).toBeHidden();
});

test('mở hướng dẫn từ menu tạm dừng, đóng lại vẫn ở menu', async ({ page }) => {
  await start(page, 1);
  await button(page, 'Tạm dừng').click();
  await button(page, 'Hướng dẫn chơi').press('Enter'); // Safari không focus nút khi bấm
  const help = page.getByRole('dialog', { name: 'Cách chơi Game Mẫu' });
  await expect(help).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(help).toBeHidden();
  await expect(menu(page)).toBeVisible();
  await expect(button(page, 'Hướng dẫn chơi')).toBeFocused();
});

test('vào ra game 20 lần: vùng chơi rỗng sau mỗi lần ra', async ({ page }) => {
  await start(page, 1);
  for (let i = 0; i < 20; i++) {
    const stage = (await page.getByTestId('stage').elementHandle())!;
    await button(page, 'Tạm dừng').click();
    await button(page, 'Trang chủ').click();
    await expect(page.locator('.resume')).toBeVisible();
    expect(await stage.evaluate((el) => el.childElementCount)).toBe(0);
    await page.getByRole('link', { name: 'Chơi tiếp' }).click();
    await expect(button(page, '+1')).toBeFocused(); // game đã mount lại
  }
});

test('hai tab: tab cũ không hiện và không đè ván mới hơn của tab kia', async ({ page, context }) => {
  await page.goto('/');
  await expect(page.locator('a.card').first()).toBeVisible();
  const b = await context.newPage();
  await b.goto(page.url());
  await start(b, 2);
  await button(b, 'Tạm dừng').click();
  await button(b, 'Trang chủ').click();
  await expect(b.locator('.resume')).toBeVisible();

  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); // quay lại tab
  await expect(page.locator('.resume')).toContainText('2 điểm');

  // Hai cửa sổ cạnh nhau: không có visibilitychange.
  await b.getByRole('link', { name: 'Chơi tiếp' }).click();
  await expect(button(b, '+1')).toBeFocused();
  await button(b, '+1').click();
  await button(b, 'Tạm dừng').click();
  await button(b, 'Trang chủ').click();
  await expect(b.locator('.resume')).toContainText('3 điểm');
  await page.getByRole('link', { name: 'Chơi tiếp' }).click();
  await expect(value(page)).toHaveText('3');
});

test('360 px: kỷ lục chuỗi thắng trên thanh đầu không chui dưới nút tạm dừng', async ({ page, site }) => {
  // Bản test chưa có game tính chuỗi thắng: đổi game mẫu sang chuỗi thắng.
  const main = readdirSync('dist-test/assets').find((f) => /^index-.*\.js$/.test(f))!;
  const source = readFileSync(`dist-test/assets/${main}`, 'utf8');
  const patched = source.replace(/(id:(["'`])mau\2.*?metric:)(["'`])score\3/s, '$1$3streak$3');
  expect(patched).not.toBe(source);
  site.override(`/assets/${main}`, patched);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/');
  await seed(page, 'records', {
    gameId: 'mau', difficulty: 'easy', plays: 3, wins: 3, best: 3, achievedAt: 1, currentStreak: 3,
  });
  await openGame(page, 'mau');
  await expect(best(page)).toHaveText('3 trận');
  const pause = (await page.getByTestId('hud-pause').boundingBox())!;
  const text = (await best(page).boundingBox())!;
  expect(text.x + text.width).toBeLessThanOrEqual(pause.x);
  expect(pause.x + pause.width).toBeLessThanOrEqual(360);
});
