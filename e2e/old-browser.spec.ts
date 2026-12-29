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
