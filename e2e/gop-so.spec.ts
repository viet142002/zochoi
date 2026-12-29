import type { Page } from '@playwright/test';
import { expect, openGame, seedSave, test } from './fixtures';

const DIRS = ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown'];
const value = (page: Page) => page.getByTestId('hud-value');
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const cell = (page: Page, i: number) => page.getByRole('gridcell').nth(i);
const grid = (page: Page) => page.getByRole('grid');
const undo = (page: Page) => page.locator('.gop-so-undo');
const labels = (page: Page) =>
  page.getByRole('gridcell').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
const press = async (page: Page, n: number) => {
  for (let i = 0; i < n; i++) await page.keyboard.press(DIRS[i % 4]!);
};
async function start(page: Page, difficulty: 'easy' | 'medium' | 'hard' = 'medium') {
  await openGame(page, 'gop-so', { difficulty, seed: 1 });
  await expect(grid(page)).toBeFocused();
}
async function drag(page: Page, x: number, y: number) {
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 60, y, { steps: 4 });
  await page.mouse.up();
}

test('chơi trọn một ván bằng bàn phím', async ({ page }) => {
  await start(page, 'hard');
  await press(page, 52);
  await expect(page.getByRole('dialog')).toContainText('280');
  await expect(page.getByRole('dialog')).toContainText('Hết ván');
});

test('kéo chuột hoặc ngón tay đi được một nước, đúng cả khi bắt đầu ngoài bàn', async ({ page }) => {
  await start(page);
  const stage = (await page.getByTestId('stage').boundingBox())!;
  const board = (await page.locator('.gop-so-board').boundingBox())!;
  const y = (stage.y + board.y) / 2; // khoảng trống phía trên bàn
  expect(y).toBeLessThan(board.y);
  await drag(page, stage.x + 200, y);
  await expect(cell(page, 15)).toHaveAccessibleName('Hàng 4, cột 4: 2');
});

test('hoàn tác ba lần rồi phím mũi tên vẫn đi được', async ({ page }) => {
  await start(page);
  await press(page, 4);
  for (let i = 0; i < 3; i++) await undo(page).click();
  await expect(undo(page)).toContainText('còn 0');
  await expect(undo(page)).toHaveAttribute('aria-disabled', 'true');
  const before = await labels(page);
  await page.keyboard.press('ArrowUp');
  await expect.poll(() => labels(page)).not.toEqual(before);
});

test('tải lại giữa ván: bàn, điểm và số lượt hoàn tác còn nguyên', async ({ page }) => {
  await start(page);
  await press(page, 6);
  await undo(page).click();
  const before = await labels(page);
  const score = await value(page).textContent();
  await page.reload();
  await expect(undo(page)).toContainText('còn 2');
  expect(await labels(page)).toEqual(before);
  await expect(value(page)).toHaveText(score!);
});

test('tải lại giữa ván rồi Chơi lại từ đầu ngay: kỷ lục là điểm của ván cũ', async ({ page }) => {
  await start(page);
  await press(page, 4);
  await expect(value(page)).toHaveText('4');
  await page.reload();
  await expect(value(page)).toHaveText('4');
  await button(page, 'Tạm dừng').click();
  await button(page, 'Chơi lại từ đầu').click();
  await button(page, 'Bỏ ván').click();
  await expect(value(page)).toHaveText('0');
  await expect(page.getByTestId('hud-best')).toHaveText('4 điểm');
});

test('ván gần 2048 nạp bằng seedSave: gộp ra 2048 thì hiện dòng goal và ván chơi tiếp được', async ({ page }) => {
  await page.goto('/');
  await seedSave(page, {
    gameId: 'gop-so', difficulty: 'medium', saveVersion: 1, value: 0, updatedAt: 1,
    state: { cells: [1024, 1024, ...Array(14).fill(0)], score: 0, rng: 1, undosLeft: 3, reachedGoal: false, history: [] },
  });
  await page.getByRole('link', { name: 'Chơi tiếp' }).click();
  await button(page, 'Đã hiểu').click();
  await expect(grid(page)).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('.gop-so-hint')).toContainText('Đạt 2048 rồi!');
  await expect(value(page)).toHaveText('2.048');
  const before = await labels(page);
  await page.keyboard.press('ArrowDown');
  await expect.poll(() => labels(page)).not.toEqual(before);
});

test('bấm Chơi lại khi chưa đi nước nào thì không hỏi', async ({ page }) => {
  await start(page);
  await button(page, 'Tạm dừng').click();
  await button(page, 'Chơi lại từ đầu').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(grid(page)).toBeFocused();
});

test('Tab tới nút hướng thì nút hiện ra và Enter đi được một nước', async ({ page, browserName }) => {
  await start(page);
  const left = button(page, 'Sang trái');
  const clipped = () => page.locator('.gop-so-dirs').evaluate((e) => getComputedStyle(e).clipPath);
  expect(await clipped()).not.toBe('none');
  // Safari chỉ Tab tới nút khi giữ Option.
  const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab';
  for (let i = 0; i < 3 && !(await left.evaluate((e) => e === document.activeElement)); i++) await page.keyboard.press(tab);
  await expect(left).toBeFocused();
  expect(await clipped()).toBe('none');
  const box = (await left.boundingBox())!;
  expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
  await page.keyboard.press('Enter');
  await expect(cell(page, 15)).toHaveAccessibleName('Hàng 4, cột 4: 2');
});

async function fits(page: Page) {
  const box = (s: string) => page.locator(s).first().boundingBox().then((b) => b!);
  const [stage, board, hint, bar] = await Promise.all(
    ['[data-testid=stage]', '.gop-so-board', '.gop-so-hint', '.gop-so-bar'].map(box),
  );
  expect(board!.x).toBeGreaterThanOrEqual(stage!.x);
  expect(board!.x + board!.width).toBeLessThanOrEqual(stage!.x + stage!.width);
  expect(board!.y).toBeGreaterThanOrEqual(stage!.y);
  expect(Math.abs(board!.width - board!.height)).toBeLessThan(1);
  expect(hint!.y).toBeGreaterThanOrEqual(board!.y + board!.height);
  expect(bar!.y).toBeGreaterThanOrEqual(hint!.y + hint!.height);
  expect(bar!.y + bar!.height).toBeLessThanOrEqual(stage!.y + stage!.height + 0.5);
  expect(await page.getByTestId('stage').evaluate((e) => e.scrollHeight <= e.clientHeight && e.scrollWidth <= e.clientWidth)).toBe(true);
}

for (const difficulty of ['easy', 'medium', 'hard'] as const) {
  test(`màn 360×640, 390×844 và 1280×800, mức ${difficulty}: bàn nằm trọn trong vùng chơi, không cuộn, không che nút`, async ({ page }) => {
    await openGame(page, 'gop-so', { difficulty });
    for (const [width, height] of [[360, 640], [390, 844], [1280, 800]] as const) {
      await page.setViewportSize({ width, height });
      await fits(page);
    }
  });
}

test.describe('tiếng Anh, giao diện tối', () => {
  test.use({ locale: 'en-US', colorScheme: 'dark', viewport: { width: 360, height: 640 } });
  test('giao diện tối và tiếng Anh: bàn, nút và dòng gợi ý hiện đủ, không tràn', async ({ page }) => {
    await openGame(page, 'gop-so', { difficulty: 'hard' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.getByText('Swipe or use the arrow keys to merge matching tiles')).toBeVisible();
    await expect(undo(page)).toHaveText('Undo · 3 left');
    await expect(page.getByRole('grid', { name: '4×4 board' })).toBeVisible();
    await fits(page);
  });
});

test('giảm hiệu ứng: ô mới hiện ngay sau nước đi', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await start(page);
  await page.keyboard.press('ArrowLeft');
  const fresh = page.locator('.gop-so-new > .gop-so-face');
  await expect(fresh).toHaveCount(1);
  expect(await fresh.evaluate((e) => [getComputedStyle(e).animationName, getComputedStyle(e).opacity])).toEqual(['none', '1']);
});

test('kéo chuột từ nút Hoàn tác rồi nhả trên nút: đi một nước, không hoàn tác', async ({ page }) => {
  await start(page);
  await press(page, 4);
  const box = (await undo(page).boundingBox())!;
  const before = await labels(page);
  await drag(page, box.x + box.width - 10, box.y + box.height / 2);
  await expect(undo(page)).toContainText('còn 3');
  expect(await labels(page)).not.toEqual(before);
});
