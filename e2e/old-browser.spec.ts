import { expect, test } from './fixtures';

test('trình duyệt cũ thấy thông báo thay vì màn trắng', async ({ page, site }) => {
  await page.addInitScript(() => { CSS.supports = () => false; });
  await page.goto(site.url);
  await expect(page.getByText('Trình duyệt này quá cũ')).toBeVisible();
  await expect(page.getByText('This browser is too old')).toBeVisible();
});

test('trình duyệt đủ mới không thấy thông báo', async ({ page, site }) => {
  await page.goto(site.url);
  await expect(page.locator('#app')).not.toBeEmpty();
  await expect(page.locator('#old-browser')).toBeHidden();
});

test('khởi động hỏng thì hiện lỗi và nút tải lại, không để màn hình trống', async ({ page, site }) => {
  await page.route('**/assets/index-*.js', (route) => route.fulfill({ contentType: 'text/javascript', body: 'throw new Error("hỏng thử")' }));
  await page.goto(site.url);
  await expect(page.getByRole('alert')).toContainText('hỏng thử');
  await expect(page.getByRole('button', { name: 'Tải lại / Reload' })).toBeVisible();
});

test('không tải được file chính thì báo tên file', async ({ page, site }) => {
  await page.route('**/assets/index-*.js', (route) => route.abort());
  await page.goto(site.url);
  await expect(page.getByRole('alert')).toContainText('Không tải được');
});

test('file chính cũ đã mất thì tự tải lại một lần và mở được trang', async ({ page, site }) => {
  let gone = true;
  await page.route('**/assets/index-*.js', (route) => {
    if (!gone) return route.fallback();
    gone = false;
    return route.fulfill({ status: 404, body: '' });
  });
  await page.goto(site.url);
  await expect(page.locator('#app')).not.toBeEmpty();
});

test('khởi động bình thường thì không hiện bảng lỗi', async ({ page, site }) => {
  await page.goto(site.url);
  await expect(page.locator('#app')).not.toBeEmpty();
  await expect(page.locator('#boot-error')).toBeHidden();
});
