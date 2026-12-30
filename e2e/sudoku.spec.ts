import type { Page } from '@playwright/test';
import type { Difficulty } from '../src/core/types';
import { solutions } from '../src/games/sudoku/solver';
import { expect, openGame, test } from './fixtures';

const cell = (page: Page, i: number) => page.locator(`[data-cell="${i}"]`);
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const value = (page: Page) => page.getByTestId('hud-value');

async function start(page: Page, difficulty: Difficulty = 'easy') {
  await openGame(page, 'sudoku', { difficulty });
  await expect(page.locator('[data-cell][data-autofocus]')).toBeFocused();
}

/** Chữ của 81 ô, ô trống là `0`. */
const readPuzzle = async (page: Page) =>
  (await page.locator('[data-cell]').allTextContents()).map((s) => s || '0').join('');

/** Đề đang hiện, lời giải và các ô trống. */
async function read(page: Page) {
  const puzzle = await readPuzzle(page);
  const solution = solutions(puzzle, 1)[0]!;
  const empty = [...puzzle].flatMap((d, i) => (d === '0' ? [i] : []));
  return { puzzle, solution, empty };
}

async function expectWon(page: Page) {
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Thắng rồi!');
  await expect(dialog).toContainText('Kỷ lục mới');
}

for (const difficulty of ['easy', 'medium', 'hard'] as const)
  test(`giải trọn một ván mức ${difficulty} bằng cách chạm thì thắng và có kỷ lục`, async ({ page }) => {
    test.slow(true, 'hơn tám mươi lần chạm');
    await start(page, difficulty);
    const { solution, empty } = await read(page);
    for (const i of empty) {
      await cell(page, i).tap();
      await button(page, solution[i]!).tap();
    }
    await expectWon(page);
  });

test('giải trọn một ván chỉ bằng bàn phím', async ({ page }) => {
  await start(page);
  const { solution, empty } = await read(page);
  let at = empty[0]!;
  for (const i of empty) {
    const down = Math.floor(i / 9) - Math.floor(at / 9);
    const right = (i % 9) - (at % 9);
    for (let n = 0; n < down; n++) await page.keyboard.press('ArrowDown');
    for (let n = 0; n < Math.abs(right); n++) await page.keyboard.press(right > 0 ? 'ArrowRight' : 'ArrowLeft');
    await page.keyboard.press(solution[i]!);
    at = i;
  }
  await expectWon(page);
});

test('chạm số trên bàn phím số rồi bấm mũi tên: ô chọn vẫn di chuyển', async ({ page }) => {
  await start(page);
  const [first] = (await read(page)).empty;
  await cell(page, first!).tap();
  await button(page, '1').tap();
  await expect(cell(page, first!)).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(cell(page, first! + 9)).toBeFocused();
});

test('điền, ghi nháp, tải lại trang rồi chơi tiếp: số, nháp và hoàn tác còn đúng', async ({ page }) => {
  await start(page);
  const [a, b] = (await read(page)).empty;
  await page.keyboard.press('5');
  await cell(page, b!).tap();
  await button(page, 'Nháp').tap();
  await button(page, '1').tap();
  await button(page, '2').tap();
  await expect(cell(page, b!)).toHaveAccessibleName(/nháp 1, 2$/);
  await expect(value(page)).toHaveText(/^0:0[1-9]$/);
  await page.reload();
  await expect(cell(page, a!)).toHaveText('5');
  await expect(cell(page, b!)).toHaveAccessibleName(/nháp 1, 2$/);
  await expect(value(page)).toHaveText(/^0:0[1-9]$/);
  await button(page, 'Hoàn tác').tap();
  await expect(cell(page, b!)).toHaveAccessibleName(/nháp 1$/);
  await button(page, 'Hoàn tác').tap();
  await button(page, 'Hoàn tác').tap();
  await expect(cell(page, a!)).toHaveText('');
  // Hoàn tác hết rồi tải lại: không thấy lại nước đầu tiên.
  await page.reload();
  await expect(page.getByText('Chạm ô, rồi chạm số')).toBeVisible();
  await expect(cell(page, a!)).toHaveText('');
});

test('menu tạm dừng mở thì số trên bàn bị ẩn, chơi tiếp thì hiện lại', async ({ page }) => {
  await start(page);
  const text = page.locator('.sudoku-text').first();
  await expect(text).toHaveCSS('visibility', 'visible');
  await button(page, 'Tạm dừng').click();
  await expect(text).toHaveCSS('visibility', 'hidden');
  await button(page, 'Chơi tiếp').click();
  await expect(text).toHaveCSS('visibility', 'visible');
});

test('chơi lại từ đầu sau một nước: có hỏi, và ván mới dùng đề khác', async ({ page }) => {
  await start(page);
  const before = await readPuzzle(page);
  await page.keyboard.press('1');
  await button(page, 'Tạm dừng').click();
  await button(page, 'Chơi lại từ đầu').click();
  await expect(page.getByText('Ván này sẽ bị bỏ. Kỷ lục và số ván không đổi.')).toBeVisible();
  await button(page, 'Bỏ ván').click();
  await expect(page.getByText('Chạm ô, rồi chạm số')).toBeVisible();
  // Cùng hạt giống trên địa chỉ, nên đề chỉ khác nhờ danh sách đã chơi.
  expect(await readPuzzle(page)).not.toBe(before);
});

/** Cạnh nhỏ nhất của các phần tử. */
const smallest = (page: Page, selector: string) =>
  page.locator(selector).evaluateAll((els) =>
    Math.min(...els.map((e) => e.getBoundingClientRect()).map((r) => Math.min(r.width, r.height))));
const noScroll = (page: Page) =>
  page.evaluate(() => {
    const root = document.scrollingElement!;
    return root.scrollHeight <= root.clientHeight && root.scrollWidth <= root.clientWidth;
  });

test('màn 360x740: ô rộng tối thiểu 38 px, mọi nút tối thiểu 44x44 px, không cuộn', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await start(page);
  expect(await smallest(page, '[data-cell]')).toBeGreaterThanOrEqual(38);
  await expect(page.locator('.sudoku-pad button')).toHaveCount(12);
  expect(await smallest(page, '.play button')).toBeGreaterThanOrEqual(44);
  expect(await noScroll(page)).toBe(true);
});

test('màn 375x553: bàn và cả 12 nút nằm trọn trong màn, không cuộn', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 553 });
  await start(page);
  await expect(page.locator('.sudoku-board')).toBeInViewport({ ratio: 1 });
  for (const b of await page.locator('.sudoku-pad button').all()) await expect(b).toBeInViewport({ ratio: 1 });
  expect(await noScroll(page)).toBe(true);
});

test.describe('giao diện tối', () => {
  test.use({ colorScheme: 'dark' });
  test('hai số trùng ở giao diện tối: ô có gạch chân và nhãn bị trùng', async ({ page }) => {
    await start(page);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    const { puzzle, empty } = await read(page);
    const first = empty[0]!;
    const row = Math.floor(first / 9) * 9;
    const twin = [...puzzle.slice(row, row + 9)].find((d) => d !== '0')!;
    await page.keyboard.press(twin);
    await expect(cell(page, first)).toHaveCSS('text-decoration-line', 'underline');
    await expect(cell(page, first)).toHaveAccessibleName(/bị trùng$/);
  });
});

test.describe('tiếng Anh', () => {
  test.use({ locale: 'en-US', viewport: { width: 360, height: 740 } });
  test('tiếng Anh ở màn 360 px: không chữ nào trên nút bị cắt', async ({ page }) => {
    await start(page);
    await expect(button(page, 'Undo')).toBeVisible();
    const clipped = () =>
      page.locator('.sudoku-pad button, .sudoku-info').evaluateAll((els) =>
        els.filter((e) => e.scrollWidth > e.clientWidth || e.scrollHeight > e.clientHeight).map((e) => e.textContent));
    expect(await clipped()).toEqual([]);
    await page.keyboard.press('1');
    await expect(page.getByText('40 empty cells')).toBeVisible();
    expect(await clipped()).toEqual([]);
  });
});

// CDP Input.dispatchTouchEvent nên chỉ chạy trên chromium.
test('ngón trượt hoặc ngón thứ hai trên bàn phím số không điền số', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'CDP chỉ có trên Chromium');
  await start(page);
  const [first] = (await read(page)).empty;
  const cdp = await page.context().newCDPSession(page);
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: { x: number; y: number; id: number }[]) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  const center = async (name: string, id: number) => {
    const box = (await button(page, name).boundingBox())!;
    return { x: box.x + box.width / 2, y: box.y + box.height / 2, id };
  };
  const one = await center('1', 0);
  await send('touchStart', [one]);
  for (const dx of [8, 16, 24]) await send('touchMove', [{ ...one, x: one.x + dx }]);
  await send('touchEnd', []);
  const two = await center('2', 1);
  await send('touchStart', [one]);
  await send('touchStart', [one, two]);
  await send('touchEnd', [one]);
  await send('touchEnd', []);
  await page.waitForTimeout(300);
  await expect(cell(page, first!)).toHaveText('');
  await button(page, '3').tap();
  await expect(cell(page, first!)).toHaveText('3');
});
