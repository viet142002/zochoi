import type { Page } from '@playwright/test';
import { expect, openGame, seedSave, skipWithoutWebGL2, test } from './fixtures';

// Hạt giống 8, mức Dễ. Bước mô phỏng cố định nên quãng đường không đổi dù máy chạy chậm.
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const canvas = (page: Page) => page.getByRole('img', { name: /Đường chạy ba làn|Three-lane road/ });
const hud = (page: Page) => page.getByTestId('hud-value');
const hint = (page: Page) => page.locator('.luot-lan-hint');
const metres = async (page: Page) => parseInt((await hud(page).textContent())!, 10);
const SLOW = { timeout: 30_000 }; // headless vẽ WebGL bằng CPU: khung chậm thì game chạy chậm theo

async function start(page: Page) {
  await openGame(page, 'luot-lan', { seed: 8 });
  await expect(canvas(page)).toBeVisible();
}

async function ends(page: Page, at: number) {
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Hết ván', SLOW);
  await expect(dialog).toContainText(`${at} m`);
  await expect(hud(page)).toHaveText(`${at} m`);
}

/** Chờ thanh trên cùng tới `from` mét rồi nhấn ngay trong trang, không phụ thuộc độ trễ của Playwright. */
const jumpAt = (page: Page, from: number) => page.evaluate((from) => new Promise<void>((done) => {
  const value = () => document.querySelector('[data-testid="hud-value"]')!;
  const tick = () => {
    if (parseInt(value().textContent!, 10) < from) return void requestAnimationFrame(tick);
    document.querySelector('canvas')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    done();
  };
  tick();
}), from);

/** Chỉ còn canvas: giấu mọi thứ đè lên, kể cả hộp thoại tạm dừng; trả số màu khác nhau. */
async function colors(page: Page) {
  const png = await canvas(page).screenshot({
    style: 'dialog, .hud, .hud-center, .luot-lan-hint { visibility: hidden !important } dialog::backdrop { display: none }',
  });
  return page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const c = Object.assign(document.createElement('canvas'), { width: 40, height: 80 });
    const g = c.getContext('2d')!;
    g.drawImage(image, 0, 0, 40, 80);
    return new Set(new Uint32Array(g.getImageData(0, 0, 40, 80).data.buffer)).size;
  }, png.toString('base64'));
}

// Nhiều ván phải chạy tới lúc đâm; chạy song song trên máy CI thì quá 30 giây mặc định.
test.describe.configure({ timeout: 90_000 });

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await skipWithoutWebGL2(page);
});

test('đứng yên thì đâm ở 47 m và bảng kết quả hiện 47 m', async ({ page }) => {
  await start(page);
  await ends(page, 47);
  await expect(page.getByRole('dialog')).toContainText('Kỷ lục mới');
});

test('ArrowLeft ngay khi vào ván thì kết quả là 71 m', async ({ page }) => {
  await start(page);
  await page.keyboard.press('ArrowLeft');
  await expect(hint(page)).toBeHidden();
  await ends(page, 71);
});

test('vuốt trái ngay khi vào ván thì kết quả là 71 m', async ({ page }) => {
  await start(page);
  await page.mouse.move(200, 500);
  await page.mouse.down();
  await page.mouse.move(140, 500, { steps: 4 });
  await page.mouse.up();
  await ends(page, 71);
});

test('nhảy khi thanh hiện từ 44 m thì qua khối đầu, kết quả là 71 m', async ({ page }) => {
  await start(page);
  await jumpAt(page, 44);
  await ends(page, 71);
});

test('tạm dừng: số mét đứng yên 1 giây; tải lại trang, chơi tiếp thì chạy từ số mét đó', async ({ page }) => {
  await start(page);
  await expect.poll(() => metres(page), SLOW).toBeGreaterThan(5);
  await button(page, 'Tạm dừng').click();
  const frozen = await metres(page);
  await page.waitForTimeout(1000);
  expect(await metres(page)).toBe(frozen);
  await page.reload();
  await expect(canvas(page)).toBeVisible();
  await expect(hud(page)).toHaveText(`${frozen} m`);
  await expect(hint(page)).toHaveCount(0);
  await ends(page, 47);
});

test('Chơi lại từ đầu ghi quãng đường hiện tại thành kỷ lục', async ({ page }) => {
  await start(page);
  await expect.poll(() => metres(page), SLOW).toBeGreaterThan(5);
  await button(page, 'Tạm dừng').click();
  const at = await metres(page);
  await button(page, 'Chơi lại từ đầu').click();
  await button(page, 'Bỏ ván').click();
  await expect(page.getByTestId('hud-best')).toHaveText(`${at} m`);
});

test('đổi kích thước khi đang tạm dừng thì cảnh vẫn hiện', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await start(page);
  await button(page, 'Tạm dừng').click();
  await page.setViewportSize({ width: 412, height: 915 });
  await expect.poll(async () => (await canvas(page).boundingBox())!.width).toBe(412);
  expect(await colors(page)).toBeGreaterThan(3);
});

test.describe('360×640', () => {
  test.use({ viewport: { width: 360, height: 640 } });

  for (const [locale, pause] of [['vi', 'Tạm dừng'], ['en', 'Pause']] as const) {
    test(`màn 360 px (${locale}): gợi ý hiện trọn, không chạm thanh trên cùng`, async ({ page }) => {
      if (locale === 'en') {
        await page.goto('/#/cai-dat');
        await page.getByRole('radio', { name: 'English' }).check();
        await expect(page.locator('html')).toHaveAttribute('lang', 'en');
      }
      await start(page);
      await button(page, pause).click(); // ván đứng yên khi đo
      const box = (await canvas(page).boundingBox())!;
      expect([box.x, box.y, box.width, box.height]).toEqual([0, 0, 360, 640]);
      await expect(hint(page)).toBeInViewport({ ratio: 1 });
      await expect(hint(page)).toContainText(locale === 'vi' ? /làn/ : /lanes/);
      const [text, bar] = [(await hint(page).boundingBox())!, (await page.locator('.hud').boundingBox())!];
      expect(text.y).toBeGreaterThan(bar.y + bar.height);
    });
  }
});

test('giảm hiệu ứng: ván vẫn chạy và kết thúc ở 47 m', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await start(page);
  await ends(page, 47);
});

test('ván dở hỏng nạp bằng seedSave: hiện màn lỗi, không còn canvas; Bỏ ván này thì chơi được ván mới', async ({ page }) => {
  await seedSave(page, {
    gameId: 'luot-lan', difficulty: 'easy', saveVersion: 1, value: 2, updatedAt: 1, state: { distance: 'x' },
  });
  await page.goto('/?seed=8#/luot-lan/choi');
  await button(page, 'Đã hiểu').click();
  await expect(page.getByText('Game gặp lỗi.')).toBeVisible();
  await expect(page.locator('canvas')).toHaveCount(0);
  await button(page, 'Bỏ ván này').click();
  await expect(canvas(page)).toBeVisible();
  await expect.poll(() => metres(page), SLOW).toBeGreaterThan(0);
});

test('mất context khi đang chơi: hiện màn lỗi; Thử lại thì còn đúng số mét', async ({ page }) => {
  await start(page);
  await expect.poll(() => metres(page), SLOW).toBeGreaterThan(5);
  await page.evaluate(() => document.querySelector('canvas')!.getContext('webgl2')!
    .getExtension('WEBGL_lose_context')!.loseContext());
  await expect(page.getByText('Game gặp lỗi.')).toBeVisible();
  await expect(page.locator('canvas')).toHaveCount(0);
  const at = await metres(page);
  await button(page, 'Thử lại').click();
  await expect(canvas(page)).toBeVisible();
  expect(await metres(page)).toBeGreaterThanOrEqual(at);
  expect(await colors(page)).toBeGreaterThan(3);
  await ends(page, 47);
});

test('vào ra game 8 lần: không còn canvas, mọi context đã mất, heap lệch dưới 10%, không có lỗi console', async ({ page, browserName }) => {
  test.slow();
  const errors: string[] = [];
  page.on('console', (message) => void (message.type() === 'error' && errors.push(message.text())));
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => {
    const refs: WeakRef<WebGL2RenderingContext>[] = ((window as unknown as { refs: typeof refs }).refs = []);
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: unknown[]) {
      const context = original.apply(this, args as Parameters<typeof original>);
      if (context && args[0] === 'webgl2') refs.push(new WeakRef(context as WebGL2RenderingContext));
      return context;
    } as typeof original;
  });
  await start(page);
  const leave = async () => {
    await button(page, 'Tạm dừng').click();
    await button(page, 'Trang chủ').click();
    await expect(page.locator('a.card').first()).toBeVisible();
  };
  await leave();
  // Bỏ context dò WebGL2 của test.
  await page.evaluate(() => void ((window as unknown as { refs: unknown[] }).refs.length = 0));

  const cdp = browserName === 'chromium' ? await page.context().newCDPSession(page) : undefined;
  await cdp?.send('Performance.enable');
  const heap = async () => {
    if (!cdp) return 0;
    await cdp.send('HeapProfiler.collectGarbage');
    const { metrics } = await cdp.send('Performance.getMetrics');
    return metrics.find((m) => m.name === 'JSHeapUsedSize')!.value;
  };
  let before = 0;
  for (let i = 1; i <= 8; i++) {
    await page.locator('a.card[href="#/luot-lan"]').first().click();
    // Lần trước để lại ván dở: chơi ván mới, không thì quãng đường cộng dồn tới lúc đâm.
    await button(page, 'Chơi').or(button(page, 'Chơi ván mới')).click();
    const discard = button(page, 'Bỏ ván');
    await expect(canvas(page).or(discard)).toBeVisible();
    if (await discard.isVisible()) await discard.click();
    await expect(canvas(page)).toBeVisible();
    await leave();
    if (i === 4) before = await heap(); // các lần đầu còn đang làm nóng
  }
  await expect(page.locator('canvas')).toHaveCount(0);
  const alive = await page.evaluate(() => (window as unknown as { refs: WeakRef<WebGL2RenderingContext>[] }).refs
    .filter((ref) => ref.deref()?.isContextLost() === false).length);
  expect(alive).toBe(0);
  if (cdp) expect(Math.abs((await heap()) - before) / before).toBeLessThan(0.1);
  expect(errors).toEqual([]);
});

test.describe('offline', () => {
  test.use({ serviceWorkers: 'allow' });

  test('mất mạng vẫn mở và chơi được @sw', async ({ page, context }) => {
    await expect(page.getByText('Sẵn sàng offline')).toBeVisible();
    await context.setOffline(true);
    await page.reload();
    await start(page);
    await ends(page, 47);
  });
});
