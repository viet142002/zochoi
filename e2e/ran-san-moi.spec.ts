import type { Page } from '@playwright/test';
import type { Difficulty } from '../src/core/types';
import { expect, openGame, seedSave, test } from './fixtures';

const root = (page: Page) => page.locator('.ran-san-moi-root');
const canvas = (page: Page) => root(page).locator('canvas');
const hud = (page: Page) => page.getByTestId('hud-value');
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const phase = (page: Page, name: string) => expect(root(page)).toHaveAttribute('data-phase', name, SLOW);
const SLOW = { timeout: 20_000 }; // ván dở có đếm ngược

const FIELD = '#16203A', FIELD2 = '#1D2A4A', BODY = '#19A974', HEAD = '#9FF0CB', FOOD = '#FFC53D', ROCK = '#A9B5D0';
const cell = (row: number, col: number) => row * 15 + col;
const center = (c: number) => [(c % 15) * 24 + 12, Math.floor(c / 15) * 24 + 12] as const;

/** Màu điểm ảnh tại các tọa độ của thế giới game. */
const pixels = (page: Page, points: (readonly [number, number])[]) => page.evaluate((points) => {
  const c = document.querySelector<HTMLCanvasElement>('.ran-san-moi-root canvas')!;
  const k = c.width / 360;
  const g = c.getContext('2d')!;
  return points.map(([x, y]) => '#' + [...g.getImageData(Math.round(x * k), Math.round(y * k), 1, 1).data.slice(0, 3)]
    .map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase());
}, points);
const pixel = async (page: Page, c: number) => (await pixels(page, [center(c)]))[0];

interface Saved { snake: number[]; dir: string; food: number }

/** Đọc một mục trong IndexedDB: giao dịch đọc xếp sau giao dịch ghi, nên có kết quả là đã commit. */
const read = <T>(page: Page, store: 'saves' | 'records', key: string | string[]) => page.evaluate(
  ([store, key]) => new Promise<unknown>((done, fail) => {
    const open = indexedDB.open('zochoi');
    open.onerror = () => fail(open.error);
    open.onsuccess = () => {
      const get = open.result.transaction(store as string).objectStore(store as string).get(key!);
      get.onsuccess = () => {
        open.result.close();
        done(get.result);
      };
    };
  }), [store, key] as const) as Promise<T | undefined>;
const saved = async (page: Page) => (await read<{ state: Saved }>(page, 'saves', 'ran-san-moi'))?.state;
const plays = async (page: Page, difficulty: Difficulty) =>
  (await read<{ plays: number }>(page, 'records', ['ran-san-moi', difficulty]))?.plays;

/** Rắn thẳng trên hàng 10, đầu ở cột `head`, dài `length`, hướng phải. */
const straight = (head: number, length = 7, food = 0, obstacles: number[] = []) => ({
  phase: 'play', snake: Array.from({ length }, (_, i) => cell(10, head - i)), dir: 'right', food, obstacles, rng: 1,
});

async function resume(page: Page, difficulty: Difficulty, state: unknown, value: number) {
  await page.goto('/');
  await seedSave(page, { gameId: 'ran-san-moi', difficulty, saveVersion: 1, value, updatedAt: 1, state });
  await page.goto('/?seed=1#/ran-san-moi/choi');
  await button(page, 'Đã hiểu').click();
}

async function start(page: Page, difficulty: Difficulty = 'easy') {
  await openGame(page, 'ran-san-moi', { difficulty, seed: 1 });
  await expect(root(page)).toBeFocused();
  await phase(page, 'ready');
}

async function over(page: Page) {
  await expect(page.getByRole('dialog')).toContainText('Hết ván', SLOW);
}

test('ván mới đứng yên có gợi ý; phím lên bắt đầu ván; tạm dừng thì ván lưu có dir là up', async ({ page }) => {
  await start(page);
  await expect(page.getByText('Vuốt hoặc bấm phím mũi tên để bắt đầu')).toBeVisible();
  await page.keyboard.press('ArrowUp');
  await phase(page, 'play');
  await button(page, 'Tạm dừng').click();
  await expect.poll(async () => (await saved(page))?.dir).toBe('up');
});

test('vuốt lên bằng chuột: ván lưu có dir là up', async ({ page }) => {
  await start(page);
  await page.mouse.move(200, 500);
  await page.mouse.down();
  await page.mouse.move(200, 440, { steps: 4 });
  await page.mouse.up();
  await phase(page, 'play');
  await button(page, 'Tạm dừng').click();
  await expect.poll(async () => (await saved(page))?.dir).toBe('up');
});

test('Dễ: đầu ở cột 14, mồi ở cột 1: đi xuyên tường và điểm thành 1', async ({ page }) => {
  await resume(page, 'easy', straight(14, 3, cell(10, 1)), 0);
  await expect(hud(page)).toHaveText('1', SLOW);
  await phase(page, 'play');
});

test('Trung bình: đầu ở cột 12, dài 7: đụng tường, bảng “Hết ván” có 4 điểm, kỷ lục 4 điểm, plays là 1', async ({ page }) => {
  await resume(page, 'medium', straight(12), 4);
  await over(page);
  await expect(page.getByRole('dialog')).toContainText('4 điểm');
  await expect(page.getByTestId('hud-best')).toHaveText('4 điểm');
  await expect.poll(() => plays(page, 'medium')).toBe(1);
});

test('Khó: vật cản ở cột 8, đầu ở cột 5, dài 3: hết ván', async ({ page }) => {
  await resume(page, 'hard', straight(5, 3, 0, [cell(10, 8)]), 0);
  await over(page);
  await phase(page, 'over');
});

test('Khó, ván mới còn đứng yên: đọc canvas thấy 12 vật cản và 1 mồi', async ({ page }) => {
  await start(page, 'hard');
  const centers = Array.from({ length: 300 }, (_, c) => center(c));
  const rocks = await pixels(page, centers.map(([x, y]) => [x, y - 7] as const));
  expect(rocks.filter((color) => color === ROCK)).toHaveLength(12);
  expect((await pixels(page, centers)).filter((color) => color === FOOD)).toHaveLength(1);
});

test('tạm dừng: hình khớp ván đã lưu', async ({ page }) => {
  await start(page);
  await page.keyboard.press('ArrowRight');
  // Ô đuôi lúc đầu thành nền: rắn đã đi ít nhất một bước.
  await expect.poll(async () => [FIELD, FIELD2].includes((await pixel(page, cell(10, 5)))!), SLOW).toBe(true);
  await button(page, 'Tạm dừng').click();
  await expect.poll(async () => {
    const state = await saved(page);
    return state && pixels(page, [center(state.snake[0]!), center(state.snake[1]!)]);
  }).toEqual([HEAD, BODY]);
});

test('tạm dừng, tải lại trang, chơi tiếp: đúng điểm, rồi ăn được mồi phía trước', async ({ page }) => {
  await resume(page, 'easy', straight(8, 7, cell(10, 1)), 4);
  await button(page, 'Tạm dừng').click();
  await expect.poll(async () => (await saved(page))?.food).toBe(cell(10, 1));
  await page.reload();
  await expect(hud(page)).toHaveText('4');
  await expect(hud(page)).toHaveText('5', SLOW);
});

test('mở ván dở 4 điểm rồi Chơi lại từ đầu ngay: có hỏi Bỏ ván; kỷ lục 4 điểm và plays là 1', async ({ page }) => {
  await resume(page, 'easy', straight(8), 4);
  await button(page, 'Tạm dừng').click();
  await button(page, 'Chơi lại từ đầu').click();
  await button(page, 'Bỏ ván').click();
  await expect(page.getByTestId('hud-best')).toHaveText('4 điểm');
  await expect.poll(() => plays(page, 'easy')).toBe(1);
  await phase(page, 'ready');
});

test('ván dở hỏng: hiện “Game gặp lỗi.”, Bỏ ván này thì chơi được ván mới', async ({ page }) => {
  await resume(page, 'easy', { snake: 'x' }, 2);
  await expect(page.getByText('Game gặp lỗi.')).toBeVisible();
  await expect(page.locator('canvas')).toHaveCount(0);
  await button(page, 'Bỏ ván này').click();
  await expect(canvas(page)).toBeVisible();
  await phase(page, 'ready');
});

for (const [width, height] of [[360, 640], [390, 844]] as const) {
  test(`màn ${width}x${height}: sân nằm trọn trong vùng chơi, trang không cuộn`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await start(page);
    const box = (await canvas(page).boundingBox())!;
    const stage = (await page.getByTestId('stage').boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(stage.x);
    expect(box.y).toBeGreaterThanOrEqual(stage.y);
    expect(box.x + box.width).toBeLessThanOrEqual(stage.x + stage.width + 0.5);
    expect(box.y + box.height).toBeLessThanOrEqual(stage.y + stage.height + 0.5);
    expect(box.width / box.height).toBeCloseTo(360 / 480, 2);
    expect(await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight]))
      .toEqual([width, height]);
  });
}

test('màn 360x640: ô gợi ý nằm dưới sân, không che ô nào', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await start(page, 'hard');
  const hint = (await page.getByText('Vuốt hoặc bấm phím mũi tên để bắt đầu').boundingBox())!;
  const field = (await canvas(page).boundingBox())!;
  expect(hint.y).toBeGreaterThanOrEqual(field.y + field.height);
  expect(hint.y + hint.height).toBeLessThanOrEqual(640);
});

test('giao diện tối và tiếng Anh: hiện “Swipe or press an arrow key to start”', async ({ browser, site }) => {
  const context = await browser.newContext({ locale: 'en-US', colorScheme: 'dark', baseURL: site.url });
  const page = await context.newPage();
  await openGame(page, 'ran-san-moi');
  await expect(page.getByText('Swipe or press an arrow key to start')).toBeVisible();
  await context.close();
});

test('vào ra game 8 lần: không còn canvas, không có lỗi console', async ({ page }) => {
  test.slow();
  const errors: string[] = [];
  page.on('console', (message) => void (message.type() === 'error' && errors.push(message.text())));
  page.on('pageerror', (error) => errors.push(error.message));
  await start(page);
  const leave = async () => {
    await page.keyboard.press('ArrowUp'); // để vòng lặp chạy thật
    await phase(page, 'play');
    await button(page, 'Tạm dừng').click();
    await button(page, 'Trang chủ').click();
    await expect(page.locator('a.card').first()).toBeVisible();
  };
  await leave();
  for (let i = 0; i < 8; i++) {
    await page.locator('a.card[href="#/ran-san-moi"]').first().click();
    // Lần trước để lại ván dở: chơi ván mới.
    await button(page, 'Chơi').or(button(page, 'Chơi ván mới')).click();
    const discard = button(page, 'Bỏ ván');
    await expect(canvas(page).or(discard)).toBeVisible();
    if (await discard.isVisible()) await discard.click();
    await phase(page, 'ready');
    await expect(root(page)).toBeFocused();
    await leave();
  }
  await expect(page.locator('canvas')).toHaveCount(0);
  expect(errors).toEqual([]);
});
