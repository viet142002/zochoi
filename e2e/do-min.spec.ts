import type { Page } from '@playwright/test';
import { createRng } from '../src/core/rng';
import type { Difficulty } from '../src/core/types';
import { SIZES } from '../src/games/do-min/difficulty';
import { placeMines } from '../src/games/do-min/logic';
import { expect, openGame, test } from './fixtures';

const value = (page: Page) => page.getByTestId('hud-value');
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const cell = (page: Page, i: number) => page.locator(`[data-cell="${i}"]`);
const scroller = (page: Page) => page.locator('.do-min-scroll');
const views = (page: Page) =>
  page.getByRole('gridcell').evaluateAll((els) => els.map((e) => e.getAttribute('data-view')));
// Ván nào trong file này cũng mở ô 0 đầu tiên, nên mìn biết trước theo hạt giống.
const minesOf = (d: Difficulty, seed: number) => placeMines(SIZES[d], 0, createRng(seed));

async function start(page: Page, difficulty: Difficulty = 'easy', seed = 1) {
  await openGame(page, 'do-min', { difficulty, seed });
  await expect(cell(page, 0)).toBeFocused();
}

async function playToWin(page: Page, difficulty: Difficulty, seed: number, open: (i: number) => Promise<void>) {
  const mines = new Set(minesOf(difficulty, seed));
  const { rows, cols } = SIZES[difficulty];
  await open(0);
  for (let i = 1; i < rows * cols; i++)
    if (!mines.has(i) && (await cell(page, i).getAttribute('data-view')) === 'closed') await open(i);
}

async function expectWon(page: Page) {
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Thắng rồi!');
  await expect(dialog).toContainText('Kỷ lục mới');
}

/** Ô nằm trọn trong khung cuộn. */
async function inView(page: Page, i: number) {
  const [box, frame] = await Promise.all([cell(page, i).boundingBox(), scroller(page).boundingBox()]);
  return (
    box!.x >= frame!.x - 0.5 && box!.y >= frame!.y - 0.5 &&
    box!.x + box!.width <= frame!.x + frame!.width + 0.5 && box!.y + box!.height <= frame!.y + frame!.height + 0.5
  );
}

for (const d of ['easy', 'medium', 'hard'] as const)
  test(`${d}: chơi thắng trọn ván chỉ bằng chạm, thấy Thắng rồi! và Kỷ lục mới`, async ({ page }) => {
    test.slow(d === 'hard', 'hơn một trăm lần chạm, WebKit mất quá 30 giây');
    await start(page, d);
    await playToWin(page, d, 1, (i) => cell(page, i).tap());
    await expectWon(page);
  });

test('Dễ: chơi thắng trọn ván chỉ bằng bàn phím', async ({ page }) => {
  await start(page);
  const mines = new Set(minesOf('easy', 1));
  const { rows, cols } = SIZES.easy;
  await page.keyboard.press('Enter');
  for (let row = 0; row < rows; row++) {
    const back = row % 2 === 1; // đi hình rắn
    for (let step = 0; step < cols; step++) {
      if (step > 0) await page.keyboard.press(back ? 'ArrowLeft' : 'ArrowRight');
      const i = row * cols + (back ? cols - 1 - step : step);
      if (!mines.has(i) && (await cell(page, i).getAttribute('data-view')) === 'closed') {
        await expect(cell(page, i)).toBeFocused();
        await page.keyboard.press('Enter');
      }
    }
    if (row < rows - 1) await page.keyboard.press('ArrowDown');
  }
  await expectWon(page);
});

test('thua: thấy bàn hiện mìn rồi bảng Thua rồi, số ván tăng, không có kỷ lục', async ({ page }) => {
  await start(page);
  const [first, second] = minesOf('easy', 1);
  await cell(page, 0).tap();
  await cell(page, first!).tap();
  await expect(cell(page, first!)).toHaveAttribute('data-view', 'exploded');
  await expect(cell(page, second!)).toHaveAttribute('data-view', 'mine');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Thua rồi');
  await expect(dialog).toContainText('Số ván đã chơi: 1');
  await expect(dialog).not.toContainText('Kỷ lục');
  await expect(page.getByTestId('hud-best')).toHaveText('Chưa chơi');
});

test.describe('360×640', () => {
  test.use({ viewport: { width: 360, height: 640 } });

  test('360×640: mức Dễ không cuộn ngang, mọi ô và nút tối thiểu 44×44', async ({ page }) => {
    await start(page);
    expect(await scroller(page).evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
    const sizes = await page
      .locator('.do-min [role=gridcell], .do-min button')
      .evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).map((r) => Math.min(r.width, r.height)));
    expect(sizes.length).toBe(82);
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(44);
  });

  test('360×640: mức Khó cuộn được tới cả bốn góc bàn; thân trang không cuộn', async ({ page }) => {
    await start(page, 'hard');
    const { rows, cols } = SIZES.hard;
    for (const i of [rows * cols - 1, cols - 1, (rows - 1) * cols, 0]) {
      await cell(page, i).scrollIntoViewIfNeeded();
      expect(await inView(page, i)).toBe(true);
    }
    expect(await page.evaluate(() => {
      const root = document.scrollingElement!;
      return root.scrollHeight <= root.clientHeight && root.scrollWidth <= root.clientWidth;
    })).toBe(true);
  });

  test('đi phím mũi tên tới góc dưới phải mức Khó thì ô đang chọn nằm trọn trong khung cuộn', async ({ page }) => {
    await start(page, 'hard');
    const { rows, cols } = SIZES.hard;
    for (let i = 1; i < cols; i++) await page.keyboard.press('ArrowRight');
    for (let i = 1; i < rows; i++) await page.keyboard.press('ArrowDown');
    await expect(cell(page, rows * cols - 1)).toBeFocused();
    expect(await inView(page, rows * cols - 1)).toBe(true);
  });

  test('đóng trang giữa ván mức Khó rồi mở lại: bàn, cờ, thời gian và ô đang chọn còn đúng, ô đó đang trong tầm nhìn', async ({ page }) => {
    await start(page, 'hard');
    await cell(page, 0).tap();
    await expect(value(page)).not.toHaveText('0:00');
    const { rows, cols } = SIZES.hard;
    const last = rows * cols - 1;
    for (let i = 1; i < cols; i++) await page.keyboard.press('ArrowRight');
    for (let i = 1; i < rows; i++) await page.keyboard.press('ArrowDown');
    await page.keyboard.press('f');
    await expect(cell(page, last)).toHaveAttribute('data-view', 'flag');
    const before = await views(page);
    await page.reload();
    await expect(cell(page, last)).toBeFocused();
    expect(await views(page)).toEqual(before);
    await expect(value(page)).toHaveText(/^\d+:\d\d$/);
    await expect(value(page)).not.toHaveText('0:00');
    expect(await inView(page, last)).toBe(true);
  });

  test('bấm nút chế độ rồi tạm dừng, chơi tiếp: bảng không nhảy về góc, phím mũi tên vẫn chạy', async ({ page }) => {
    await start(page, 'hard');
    await scroller(page).evaluate((e) => e.scrollTo(e.scrollWidth, e.scrollHeight));
    const scroll = () => scroller(page).evaluate((e) => [e.scrollLeft, e.scrollTop]);
    const before = await scroll();
    await button(page, 'Cắm cờ').tap();
    await expect(cell(page, 0)).toBeFocused();
    await button(page, 'Tạm dừng').click();
    await button(page, 'Chơi tiếp').click();
    await expect(cell(page, 0)).toBeFocused();
    expect(await scroll()).toEqual(before);
    await page.keyboard.press('ArrowRight');
    await expect(cell(page, 1)).toBeFocused();
  });

  test('đổi cỡ màn 390×844 sang 360×640 giữa ván: hai nút vẫn thấy được', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await start(page, 'hard');
    await cell(page, 0).tap();
    await page.setViewportSize({ width: 360, height: 640 });
    for (const name of ['Mở', 'Cắm cờ']) await expect(button(page, name)).toBeInViewport({ ratio: 1 });
  });
});

test('tạm dừng 3 giây thì thời gian không tăng', async ({ page }) => {
  await start(page);
  await cell(page, 0).tap();
  await expect(value(page)).not.toHaveText('0:00');
  await button(page, 'Tạm dừng').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  const at = (await value(page).textContent())!;
  await page.waitForTimeout(3000);
  await expect(value(page)).toHaveText(at);
  await button(page, 'Chơi tiếp').click();
  await expect(value(page)).not.toHaveText(at);
});

test('Chơi lại từ đầu giữa ván báo không đổi kỷ lục; đồng ý thì số ván không tăng', async ({ page }) => {
  await start(page);
  await cell(page, 0).tap();
  await button(page, 'Tạm dừng').click();
  await button(page, 'Chơi lại từ đầu').click();
  await expect(page.getByText('Ván này sẽ bị bỏ. Kỷ lục và số ván không đổi.')).toBeVisible();
  await button(page, 'Bỏ ván').click();
  await expect(cell(page, 0)).toHaveAttribute('data-view', 'closed');
  // Ván mới cùng hạt giống trên địa chỉ: thua ngay để đọc số ván.
  await cell(page, 0).tap();
  await cell(page, minesOf('easy', 1)[0]!).tap();
  await expect(page.getByRole('dialog')).toContainText('Số ván đã chơi: 1');
});

test.describe('tiếng Anh, giao diện tối', () => {
  test.use({ locale: 'en-US', colorScheme: 'dark', viewport: { width: 360, height: 640 } });
  test('tiếng Anh, giao diện tối: nhãn ô, nút và gợi ý đều là tiếng Anh, chữ không bị cắt ở 360 px', async ({ page }) => {
    await openGame(page, 'do-min');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(cell(page, 0)).toHaveAccessibleName('Row 1, column 1: closed');
    await expect(page.getByRole('grid', { name: 'Minefield board' })).toBeVisible();
    await expect(button(page, 'Open')).toHaveAttribute('aria-pressed', 'true');
    await expect(button(page, 'Flag')).toBeVisible();
    const fits = (s: string) => page.locator(s).evaluate((e) => e.scrollWidth <= e.clientWidth);
    await expect(page.getByText('Tap to open, hold to flag')).toBeVisible();
    expect(await fits('.do-min-info')).toBe(true);
    await cell(page, 0).tap();
    await expect(page.getByText('10 mines left')).toBeVisible();
    expect(await fits('.do-min-info')).toBe(true);
  });
});

// Hai test sau dùng CDP Input.dispatchTouchEvent nên chỉ chạy trên chromium.
async function touch(page: Page, points: { x: number; y: number }[], holdMs: number) {
  const cdp = await page.context().newCDPSession(page);
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: { x: number; y: number }[]) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  await send('touchStart', [points[0]!]);
  for (const point of points.slice(1)) await send('touchMove', [point]);
  await page.waitForTimeout(holdMs);
  await send('touchEnd', []);
}

async function center(page: Page, i: number) {
  const box = (await cell(page, i).boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

test('chạm giữ thật cắm cờ đúng một lần và không mở ô', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'CDP chỉ có trên Chromium');
  await start(page);
  await touch(page, [await center(page, 9)], 1000);
  await expect(cell(page, 9)).toHaveAttribute('data-view', 'flag');
  await page.waitForTimeout(500);
  expect((await views(page)).filter((v) => v !== 'closed')).toEqual(['flag']);
});

test('kéo bảng thật bắt đầu từ một ô: bảng cuộn, không ô nào đổi', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'CDP chỉ có trên Chromium');
  await start(page, 'hard');
  const from = await center(page, 4 * SIZES.hard.cols + 4);
  await touch(page, Array.from({ length: 8 }, (_, i) => ({ x: from.x, y: from.y - i * 20 })), 600);
  await expect.poll(() => scroller(page).evaluate((e) => e.scrollTop)).toBeGreaterThan(0);
  expect((await views(page)).every((v) => v === 'closed')).toBe(true);
});
