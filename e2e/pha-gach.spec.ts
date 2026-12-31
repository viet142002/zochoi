import type { Page } from '@playwright/test';
import { expect, openGame, test } from './fixtures';

const root = (page: Page) => page.locator('.pha-gach-root');
const canvas = (page: Page) => root(page).locator('canvas');
const hud = (page: Page) => page.getByTestId('hud-value');
const phase = (page: Page, name: string) => expect(root(page)).toHaveAttribute('data-phase', name);
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

async function start(page: Page, difficulty: 'easy' | 'hard' = 'easy') {
  await openGame(page, 'pha-gach', { difficulty, seed: 1 });
  await expect(root(page)).toBeFocused();
  await phase(page, 'serve');
}

/** Màu điểm ảnh tại tọa độ của thế giới game. */
const pixel = (page: Page, x: number, y: number) => page.evaluate(([x, y]) => {
  const c = document.querySelector<HTMLCanvasElement>('.pha-gach-root canvas')!;
  const k = c.width / 360;
  const data = c.getContext('2d')!.getImageData(Math.round(x! * k), Math.round(y! * k), 1, 1).data;
  return '#' + [...data.slice(0, 3)].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
}, [x, y]);

/** Đọc ván đã ghi: giao dịch đọc xếp sau giao dịch ghi, nên có kết quả là đã commit. */
const savedLives = (page: Page) => page.evaluate(() => new Promise<number | undefined>((done, fail) => {
  const open = indexedDB.open('zochoi');
  open.onerror = () => fail(open.error);
  open.onsuccess = () => {
    const get = open.result.transaction('saves').objectStore('saves').get('pha-gach');
    get.onsuccess = () => {
      open.result.close();
      done((get.result as { state: { lives: number } } | undefined)?.state.lives);
    };
  };
}));

test('thả bóng bằng phím cách, phá được gạch, điểm trên thanh trên cùng tăng', async ({ page }) => {
  await start(page);
  await expect(root(page)).toContainText('5 mạng');
  await page.keyboard.press('Space');
  await phase(page, 'play');
  await expect(hud(page)).not.toHaveText('0', { timeout: 10_000 });
});

test('chuột di chuyển thanh đỡ, nhấp chuột thả bóng', async ({ page }) => {
  await start(page);
  const box = (await canvas(page).boundingBox())!;
  const at = (x: number) => [box.x + (x * box.width) / 360, box.y + box.height * 0.7] as const;
  expect(await pixel(page, 60, 446)).toBe('#16203A');
  await page.mouse.move(...at(60));
  await expect.poll(() => pixel(page, 60, 446)).toBe('#8FD3FF');
  await phase(page, 'serve');
  await page.mouse.click(...at(60));
  await phase(page, 'play');
});

test('chạm thật bằng touchscreen thì thả bóng', async ({ page }) => {
  await start(page);
  await page.touchscreen.tap(100, 500);
  await phase(page, 'play');
});

test('mức Khó: mất hai mạng thì hiện bảng kết quả “Hết ván” và điểm được ghi vào kỷ lục', async ({ page }) => {
  test.setTimeout(120_000);
  await start(page, 'hard');
  await page.keyboard.down('ArrowLeft'); // thanh đỡ nằm yên ở mép trái
  await expect.poll(async () => {
    if ((await root(page).getAttribute('data-phase')) === 'serve') await page.keyboard.press('Space');
    return root(page).getAttribute('data-phase');
  }, { timeout: 90_000 }).toBe('over');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Hết ván');
  await expect(dialog).toContainText('Kỷ lục mới');
  await expect(hud(page)).not.toHaveText('0');
  await expect(page.getByTestId('hud-best')).toHaveText(`${await hud(page).textContent()} điểm`);
});

test('tạm dừng giữa lúc bóng bay, tải lại trang, chơi tiếp: đúng điểm và số mạng', async ({ page }) => {
  await start(page);
  await page.keyboard.press('Space');
  await expect(hud(page)).not.toHaveText('0', { timeout: 10_000 });
  await button(page, 'Tạm dừng').click();
  const score = (await hud(page).textContent())!;
  await expect.poll(() => savedLives(page)).toBe(5);
  await page.reload();
  await expect(hud(page)).toHaveText(score);
  await expect(root(page)).toContainText('5 mạng');
  await phase(page, 'play');
  await expect(hud(page)).not.toHaveText(score, { timeout: 20_000 }); // đếm ngược xong, bóng bay tiếp
});

for (const [width, height] of [[360, 640], [390, 844]] as const) {
  test(`màn ${width}x${height}: canvas nằm trọn trong vùng chơi, trang không cuộn`, async ({ page }) => {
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

test('giao diện tối và tiếng Anh: chữ gợi ý là “Tap or press Space to launch the ball”', async ({ browser, site }) => {
  const context = await browser.newContext({ locale: 'en-US', colorScheme: 'dark', baseURL: site.url });
  const page = await context.newPage();
  await openGame(page, 'pha-gach');
  await expect(page.getByText('Tap or press Space to launch the ball')).toBeVisible();
  await expect(root(page)).toContainText('5 lives');
  await context.close();
});

test('sân có vẽ gạch: canvas chứa điểm ảnh màu #FF6B57', async ({ page }) => {
  await start(page);
  expect(await pixel(page, 22, 56)).toBe('#FF6B57'); // viên đầu tiên của hàng đầu
});

test('vào ra game 20 lần: không còn canvas nào trong trang', async ({ page }) => {
  test.slow();
  await start(page);
  const leave = async () => {
    await button(page, 'Tạm dừng').click();
    await button(page, 'Trang chủ').click();
    await expect(page.locator('a.card').first()).toBeVisible();
  };
  await leave();
  for (let i = 0; i < 20; i++) {
    await page.locator('a.card[href="#/pha-gach"]').click();
    await button(page, 'Chơi').click();
    await expect(canvas(page)).toBeVisible();
    await leave();
  }
  await expect(page.locator('canvas')).toHaveCount(0);
});
