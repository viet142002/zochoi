import type { Page } from '@playwright/test';
import { expect, openGame, seedSave, skipWithoutWebGL2, test } from './fixtures';

const root = (page: Page) => page.locator('.thap-chong-root');
const offset = async (page: Page) => Number(await root(page).getAttribute('data-offset'));

async function start(page: Page) {
  await page.goto('/');
  await skipWithoutWebGL2(page);
  await openGame(page, 'thap-chong');
  await expect(root(page)).toBeFocused();
}

// Chờ khối tới đúng vị trí rồi chạm ngay trong trang, để không phụ thuộc độ trễ của Playwright.
const dropAt = (page: Page, from: number, to: number) => page.evaluate(([a, b]) => new Promise<void>((done) => {
  const el = document.querySelector<HTMLElement>('.thap-chong-root')!;
  const tick = () => {
    const o = Number(el.dataset.offset);
    if (o < a! || o > b!) return void requestAnimationFrame(tick);
    el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, isPrimary: true, button: 0 }));
    done();
  };
  tick();
}), [from, to]);
const perfect = (page: Page) => dropAt(page, -0.16, 0); // mức Dễ, ngưỡng 0,24
const miss = (page: Page) => dropAt(page, 3.1, 3.5); // khối 3×3 nằm hẳn ngoài
const nearCenter = (page: Page) => page.waitForFunction(() =>
  Math.abs(Number(document.querySelector<HTMLElement>('.thap-chong-root')!.dataset.offset)) < 1);
const floors = (page: Page, n: number) => expect(root(page)).toHaveAttribute('data-floors', String(n));

test('thả khớp: lên một tầng, giữ nguyên cạnh', async ({ page }) => {
  await start(page);
  await perfect(page);
  await floors(page, 1);
  await expect(root(page)).toHaveAttribute('data-size', '3.00,3.00');
  await expect(page.getByTestId('hud-value')).toHaveText('1');
});

test('thả lệch khoảng 1 đơn vị: cạnh x còn từ 1,7 đến 2,3', async ({ page }) => {
  await start(page);
  await dropAt(page, -1.1, -0.9);
  await floors(page, 1);
  const [w, d] = (await root(page).getAttribute('data-size'))!.split(',').map(Number);
  expect(w).toBeGreaterThanOrEqual(1.7);
  expect(w).toBeLessThanOrEqual(2.3);
  expect(d).toBe(3);
});

test('thả trượt sau hai tầng: bảng Hết ván hiện 2 tầng và Kỷ lục mới', async ({ page }) => {
  await start(page);
  await perfect(page);
  await perfect(page);
  await miss(page);
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Hết ván');
  await expect(dialog).toContainText('2 tầng');
  await expect(dialog).toContainText('Kỷ lục mới');
});

test('chạm thật bằng page.tap và phím cách đều thả được khối', async ({ page }) => {
  await start(page);
  await nearCenter(page);
  await page.touchscreen.tap(200, 500);
  await floors(page, 1);
  await nearCenter(page);
  await page.keyboard.press('Space');
  await floors(page, 2);
});

test('hai ngón chạm cùng khung chỉ thả một khối, ván vẫn chạy', async ({ page }) => {
  await start(page);
  // Hai lần chạm trong cùng một khung: độ trễ của Playwright không được lọt qua cửa chặn 150 ms.
  await page.evaluate(() => new Promise<void>((done) => {
    const el = document.querySelector<HTMLElement>('.thap-chong-root')!;
    const tap = (isPrimary: boolean) =>
      el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, isPrimary, button: 0 }));
    const tick = () => {
      const o = Number(el.dataset.offset);
      if (o < -0.16 || o > 0) return void requestAnimationFrame(tick);
      tap(true);
      tap(false);
      done();
    };
    tick();
  }));
  await floors(page, 1);
  const before = await offset(page);
  await expect.poll(() => offset(page)).not.toBe(before);
});

test('ngón đầu còn giữ trên màn, ngón thứ hai vẫn thả được khối', async ({ page }) => {
  await start(page);
  await perfect(page); // ngón đầu chạm xuống, không nhấc
  await nearCenter(page);
  await root(page).dispatchEvent('pointerdown', { isPrimary: false, button: 0 });
  await floors(page, 2);
});

test('giữ phím cách và chuột phải không thả khối', async ({ page }) => {
  await start(page);
  await nearCenter(page);
  await root(page).dispatchEvent('keydown', { key: ' ', code: 'Space', repeat: true });
  await root(page).dispatchEvent('pointerdown', { isPrimary: true, button: 2 });
  await floors(page, 0);
});

test('trang khựng 60 ms sau khi chạm: vị trí thả theo lúc chạm', async ({ page }) => {
  await start(page);
  for (let i = 1; i <= 5; i++) {
    await page.evaluate(() => new Promise<void>((done) => {
      const el = document.querySelector<HTMLElement>('.thap-chong-root')!;
      const tick = () => {
        const o = Number(el.dataset.offset);
        if (o < -0.16 || o > 0) return void requestAnimationFrame(tick);
        const event = new PointerEvent('pointerdown', { bubbles: true, isPrimary: true, button: 0 });
        const until = performance.now() + 60; // ở mức Dễ, 60 ms là 0,12 đơn vị
        while (performance.now() < until);
        el.dispatchEvent(event);
        done();
      };
      tick();
    }));
    await floors(page, i);
    await expect(root(page)).toHaveAttribute('data-size', '3.00,3.00');
  }
});

test('tạm dừng: data-offset đứng yên 500 ms; chơi tiếp thì chạy lại từ đó', async ({ page }) => {
  await start(page);
  await page.getByRole('button', { name: 'Tạm dừng' }).click();
  const frozen = await offset(page);
  await page.waitForTimeout(500);
  expect(await offset(page)).toBe(frozen);
  // Khối đi tiếp từ chỗ cũ, không nhảy: đọc ngay ở khung đầu tiên có thay đổi.
  const next = page.evaluate((from) => new Promise<number>((done) => {
    const el = document.querySelector<HTMLElement>('.thap-chong-root')!;
    const tick = () => (Number(el.dataset.offset) === from
      ? void requestAnimationFrame(tick)
      : done(Number(el.dataset.offset)));
    tick();
  }), frozen);
  await page.getByRole('button', { name: 'Chơi tiếp' }).click();
  expect(Math.abs((await next) - frozen)).toBeLessThan(0.5);
});

test.describe('360×640', () => {
  test.use({ viewport: { width: 360, height: 640 } });

  test('360×640: canvas phủ đúng màn, gợi ý không bị che và mất sau lần thả đầu', async ({ page }) => {
    await start(page);
    const hint = page.getByText(/thả khối$/);
    await expect(hint).toBeInViewport({ ratio: 1 });
    const box = (await root(page).locator('canvas').boundingBox())!;
    expect([box.x, box.y, box.width, box.height]).toEqual([0, 0, 360, 640]);
    await perfect(page);
    await expect(hint).toBeHidden();
  });
});

// Hiệu ứng dài 0,6 giây theo dt (chặn 0,1 giây mỗi khung): máy test chạy song song vẽ chậm thì lâu hơn đồng hồ thật.
const ENDS_MS = 4000;
const effect = (page: Page) => root(page).getAttribute('data-effect');
/** Ghi lại mọi giá trị data-effect, kể cả giá trị chỉ tồn tại vài trăm ms. */
const watchEffects = (page: Page) => page.evaluate(() => {
  const el = document.querySelector<HTMLElement>('.thap-chong-root')!;
  const seen: string[] = ((window as unknown as { effects: string[] }).effects = []);
  new MutationObserver(() => seen.push(el.dataset.effect!)).observe(el, { attributeFilter: ['data-effect'] });
});
const effects = (page: Page) => page.evaluate(() => (window as unknown as { effects: string[] }).effects);

test('khớp, cắt và trượt cho ba hiệu ứng khác nhau, rồi tự hết', async ({ page }) => {
  await start(page);
  await watchEffects(page);
  await perfect(page);
  await expect.poll(() => effect(page), { timeout: ENDS_MS }).toBe('');
  await dropAt(page, -1.1, -0.9);
  await expect.poll(() => effect(page), { timeout: ENDS_MS }).toBe('');
  await miss(page);
  await expect.poll(() => effect(page), { timeout: ENDS_MS }).toBe('');
  expect((await effects(page)).filter(Boolean).filter((e, i, all) => e !== all[i - 1])).toEqual(['perfect', 'cut', 'lose']);
});

test('giảm hiệu ứng: cắt khối không có mảnh rơi, chơi vẫn đúng', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await start(page);
  await watchEffects(page);
  await dropAt(page, -1.1, -0.9);
  await floors(page, 1);
  await perfect(page);
  await floors(page, 2);
  expect(await effects(page)).not.toContain('cut');
  expect(await effects(page)).toContain('perfect');
});

test('đủ 5 tầng thì vùng aria-live đọc “5 tầng”', async ({ page }) => {
  await start(page);
  for (let i = 0; i < 5; i++) await perfect(page);
  await expect(page.locator('[aria-live]')).toHaveText('5 tầng');
});

test('sau khi hết ván, vòng lặp dừng: không còn requestAnimationFrame nào được gọi khi hiệu ứng xong', async ({ page }) => {
  await start(page);
  await miss(page);
  await expect.poll(() => effect(page), { timeout: ENDS_MS }).toBe('');
  const calls = await page.evaluate(() => new Promise<number>((done) => {
    const original = window.requestAnimationFrame;
    let n = 0;
    window.requestAnimationFrame = (cb) => {
      n++;
      return original(cb);
    };
    setTimeout(() => done(n), 500);
  }));
  expect(calls).toBe(0);
});

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const canvas = (page: Page) => root(page).locator('canvas');
const size = (page: Page) => root(page).getAttribute('data-size');

async function twoFloors(page: Page) {
  await start(page);
  await dropAt(page, -0.6, -0.4); // cắt một phần để cạnh khác khối đầu
  await perfect(page);
  await floors(page, 2);
}

/** Chỉ còn canvas: giấu mọi thứ đè lên, kể cả hộp thoại tạm dừng. */
const shot = (page: Page) => canvas(page).screenshot({
  style: 'dialog, .hud, .hud-center, .thap-chong-hint { visibility: hidden !important } dialog::backdrop { display: none }',
});
const colors = (page: Page, png: Buffer) => page.evaluate(async (data) => {
  const image = new Image();
  image.src = `data:image/png;base64,${data}`;
  await image.decode();
  const c = Object.assign(document.createElement('canvas'), { width: 40, height: 80 });
  const g = c.getContext('2d')!;
  g.drawImage(image, 0, 0, 40, 80);
  const pixels = new Uint32Array(g.getImageData(0, 0, 40, 80).data.buffer);
  return new Set(pixels).size;
}, png.toString('base64'));

type LoseWindow = Window & { lose: WEBGL_lose_context };
const loseContext = (page: Page) => page.evaluate(() => {
  const gl = document.querySelector<HTMLCanvasElement>('.thap-chong-root canvas')!.getContext('webgl2')!;
  (window as unknown as LoseWindow).lose = gl.getExtension('WEBGL_lose_context')!;
  (window as unknown as LoseWindow).lose.loseContext();
});
const restoreContext = (page: Page) => page.evaluate(() => (window as unknown as LoseWindow).lose.restoreContext());

test('hai tầng, tải lại trang: sau đếm ngược vẫn 2 tầng, đúng cạnh khối, khối chạy tiếp từ chỗ cũ', async ({ page }) => {
  await twoFloors(page);
  const before = await size(page);
  expect(before).not.toBe('3.00,3.00');
  await button(page, 'Tạm dừng').click();
  const frozen = await offset(page);
  await page.reload();
  await floors(page, 2);
  await expect(root(page)).toHaveAttribute('data-size', before!);
  expect(Math.abs((await offset(page)) - frozen)).toBeLessThan(0.1); // đang đếm ngược: khối đứng đúng chỗ cũ
  await expect(page.getByTestId('hud-value')).toHaveText('2');
  await expect.poll(() => offset(page), { timeout: 8000 }).not.toBe(frozen);
});

test('chưa có tầng nào mà thoát ra: không có thẻ Đang chơi dở', async ({ page }) => {
  await start(page);
  await button(page, 'Tạm dừng').click();
  await button(page, 'Trang chủ').click();
  await expect(page.locator('a.card').first()).toBeVisible();
  await expect(page.getByText('Đang chơi dở')).toHaveCount(0);
});

test('bỏ ván đang có 2 tầng: kỷ lục là 2 tầng, số ván tăng 1', async ({ page }) => {
  await twoFloors(page);
  await button(page, 'Tạm dừng').click();
  await button(page, 'Chơi lại từ đầu').click();
  await button(page, 'Bỏ ván').click();
  await floors(page, 0);
  await expect(page.getByTestId('hud-best')).toHaveText('2 tầng');
  await miss(page);
  await expect(page.getByRole('dialog')).toContainText('Số ván đã chơi: 2');
});

test('ván dở hỏng: hiện màn lỗi, không còn canvas; Bỏ ván này thì chơi được ván mới', async ({ page }) => {
  await page.goto('/');
  await skipWithoutWebGL2(page);
  await seedSave(page, {
    gameId: 'thap-chong', difficulty: 'easy', saveVersion: 1, value: 2, updatedAt: 1, state: { floors: 'x' },
  });
  await page.goto('/#/thap-chong/choi');
  await button(page, 'Đã hiểu').click();
  await expect(page.getByText('Game gặp lỗi.')).toBeVisible();
  await expect(page.locator('canvas')).toHaveCount(0);
  await button(page, 'Bỏ ván này').click();
  await floors(page, 0);
  await perfect(page);
  await floors(page, 1);
});

test('mất context khi đang tạm dừng rồi có lại: cảnh được vẽ lại, chơi tiếp bình thường', async ({ page }) => {
  await twoFloors(page);
  await button(page, 'Tạm dừng').click();
  const before = await shot(page);
  expect(await colors(page, before)).toBeGreaterThan(3);
  await loseContext(page);
  await page.waitForTimeout(200);
  await restoreContext(page);
  await expect.poll(async () => colors(page, await shot(page))).toBeGreaterThan(3);
  await expect(page.getByText('Game gặp lỗi.')).toBeHidden();
  await button(page, 'Chơi tiếp').click();
  await expect(page.getByTestId('hud-pause')).toBeEnabled();
  await page.waitForTimeout(3500); // đếm ngược
  await perfect(page);
  await floors(page, 3);
});

test('mất context khi đang chơi: hiện màn lỗi; Thử lại thì còn đúng số tầng', async ({ page }) => {
  await twoFloors(page);
  const before = await size(page);
  await loseContext(page);
  await expect(page.getByText('Game gặp lỗi.')).toBeVisible();
  await expect(page.locator('canvas')).toHaveCount(0);
  await button(page, 'Thử lại').click();
  await floors(page, 2);
  await expect(root(page)).toHaveAttribute('data-size', before!);
  expect(await colors(page, await shot(page))).toBeGreaterThan(3);
});

test('đổi kích thước cửa sổ khi tạm dừng: cảnh không bị trắng', async ({ page }) => {
  await twoFloors(page);
  await button(page, 'Tạm dừng').click();
  await page.setViewportSize({ width: 360, height: 640 });
  await expect.poll(async () => (await canvas(page).boundingBox())!.width).toBe(360);
  expect(await colors(page, await shot(page))).toBeGreaterThan(3);
});

test('vào ra 20 lần: không còn canvas, mọi context đã mất, heap lệch dưới 10%', async ({ page, browserName }) => {
  test.slow();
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
  for (let i = 1; i <= 20; i++) {
    await page.locator('a.card[href="#/thap-chong"]').click();
    await button(page, 'Chơi').click();
    await expect(canvas(page)).toBeVisible();
    await leave();
    if (i === 10) before = await heap(); // lần 5 còn đang làm nóng: đo được thêm 11% tới lần 10 rồi đi ngang
  }
  expect(await page.locator('canvas').count()).toBe(0);
  const alive = await page.evaluate(() => (window as unknown as { refs: WeakRef<WebGL2RenderingContext>[] }).refs
    .filter((ref) => ref.deref()?.isContextLost() === false).length);
  expect(alive).toBe(0);
  if (cdp) expect(Math.abs((await heap()) - before) / before).toBeLessThan(0.1);
});

test.describe('offline', () => {
  test.use({ serviceWorkers: 'allow' });

  test('service worker sẵn sàng, tắt mạng, tải lại, thả được một khối @sw', async ({ page, context }) => {
    await page.goto('/');
    await expect(page.getByText('Sẵn sàng offline')).toBeVisible();
    await context.setOffline(true);
    await page.reload();
    await skipWithoutWebGL2(page);
    await openGame(page, 'thap-chong');
    await expect(root(page)).toBeFocused();
    await perfect(page);
    await floors(page, 1);
  });
});
