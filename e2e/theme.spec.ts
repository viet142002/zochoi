import { expect, test } from './fixtures';

test('theo máy: đổi chế độ của máy thì trang đổi theo', async ({ page, site }) => {
  await page.emulateMedia({ colorScheme: 'dark' }); await page.goto(site.url);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});
test('lựa chọn đã lưu áp dụng trước khi có JavaScript của ứng dụng', async ({ page, site }) => {
  await page.addInitScript(() => localStorage.setItem('zochoi-theme', 'dark'));
  await page.route('**/assets/*.js', (r) => r.abort()); await page.goto(site.url);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});
