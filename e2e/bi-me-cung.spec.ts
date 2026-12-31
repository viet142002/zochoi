import type { Page } from '@playwright/test';
import { expect, openGame, seedSave, skipWithoutWebGL2, test } from './fixtures';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const canvas = (page: Page) => page.getByRole('img', { name: /Mê cung|maze/ });
const hud = (page: Page) => page.getByTestId('hud-value');
const panel = (page: Page) => page.getByRole('group', { name: 'Bạn muốn điều khiển bi thế nào?' });
const menu = (page: Page) => page.getByRole('dialog', { name: 'Tạm dừng' });
const SLOW = { timeout: 30_000 }; // headless vẽ WebGL bằng CPU: khung chậm thì game chạy chậm theo

interface Ball { x: number; y: number; vx: number; vy: number }
type Hook = Window & { __biMeCung: { ball: Ball; falling: number; maze: { size: number; open: number[]; holes: number[] } } };
const ball = (page: Page) => page.evaluate(() => ({ ...(window as unknown as Hook).__biMeCung.ball }));
const maze = (page: Page) => page.evaluate(() => (window as unknown as Hook).__biMeCung.maze);
const put = (page: Page, x: number, y: number) =>
  page.evaluate(([x, y]) => void Object.assign((window as unknown as Hook).__biMeCung.ball, { x, y, vx: 0, vy: 0 }), [x, y] as const);
const speed = async (page: Page) => {
  const b = await ball(page);
  return Math.hypot(b.vx, b.vy);
};
const fromStart = async (page: Page) => {
  const b = await ball(page);
  return Math.hypot(b.x - 0.5, b.y - 0.5);
};
const seconds = async (page: Page) => {
  const [m, s] = (await hud(page).textContent())!.split(':').map(Number);
  return m! * 60 + s!;
};
/** Chờ đồng hồ đi thêm ít nhất một giây: ván đang chạy thật. */
async function ticks(page: Page) {
  const at = await seconds(page);
  await expect.poll(() => seconds(page), SLOW).toBeGreaterThan(at);
}

const coarse = (page: Page, matches: boolean) => page.addInitScript((matches) => {
  const real = window.matchMedia.bind(window);
  window.matchMedia = (query) => {
    const list = real(query);
    if (query === '(pointer: coarse)') Object.defineProperty(list, 'matches', { get: () => matches });
    return list;
  };
}, matches);

type Permission = 'granted' | 'denied' | 'needs-gesture' | 'pending';
type SensorWindow = Window & { angles: [number, number]; grant(): void };

/** Cảm biến giả phát góc hiện tại mỗi 50 ms, như máy thật. */
async function fakeSensor(page: Page, o: { permission?: Permission; silent?: boolean } = {}) {
  await coarse(page, true);
  await page.addInitScript(({ permission, silent }) => {
    const w = window as unknown as SensorWindow;
    w.angles = [0, 0];
    class Orientation extends Event {
      beta: number;
      gamma: number;
      constructor(type: string, init: { beta: number; gamma: number }) {
        super(type);
        this.beta = init.beta;
        this.gamma = init.gamma;
      }
    }
    if (permission) {
      const pending = new Promise<string>((done) => (w.grant = () => done('granted')));
      Object.assign(Orientation, {
        requestPermission: () => {
          if (permission === 'pending') return pending;
          if (permission !== 'needs-gesture') return Promise.resolve(permission);
          // Chỉ cấp khi đang trong lời xử lý click; userActivation không dùng được vì Playwright tự cấp.
          if (window.event?.type === 'click') return Promise.resolve('granted');
          return Promise.reject(new DOMException('cần một lần chạm', 'NotAllowedError'));
        },
      });
    }
    Object.defineProperty(window, 'DeviceOrientationEvent', { configurable: true, value: Orientation });
    if (!silent) {
      setInterval(() => {
        const [beta, gamma] = w.angles;
        window.dispatchEvent(new Orientation('deviceorientation', { beta, gamma }));
      }, 50);
    }
  }, o);
}
const tilt = (page: Page, beta: number, gamma: number) =>
  page.evaluate((angles) => void ((window as unknown as SensorWindow).angles = angles), [beta, gamma] as [number, number]);

async function start(page: Page, difficulty: 'easy' | 'medium' | 'hard' = 'easy') {
  await openGame(page, 'bi-me-cung', { seed: 8, difficulty });
  await expect(canvas(page)).toBeVisible();
}
async function dragFrom(page: Page) {
  await page.mouse.move(150, 400);
  await page.mouse.down();
  await page.mouse.move(250, 500, { steps: 4 }); // chéo xuống phải: ô xuất phát luôn mở ít nhất một phía
}
async function resume(page: Page) {
  await button(page, 'Chơi tiếp').click();
  await expect(menu(page)).toBeHidden();
  await expect(page.locator('.countdown')).toHaveCount(0, SLOW);
}

test.describe.configure({ timeout: 90_000 });

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await skipWithoutWebGL2(page);
});

test.describe('chuột và bàn phím', () => {
  test.beforeEach(({ page }) => coarse(page, false));

  test('mũi tên làm bi lăn; tạm dừng thì bi và đồng hồ đứng yên', async ({ page }) => {
    await start(page);
    await expect(panel(page)).toBeHidden();
    await page.keyboard.down('ArrowRight');
    await page.keyboard.down('ArrowDown');
    await expect.poll(() => fromStart(page), SLOW).toBeGreaterThan(0.3);
    await page.keyboard.press('Escape');
    await expect(menu(page)).toBeVisible();
    const [at, time] = [await ball(page), await hud(page).textContent()];
    await page.waitForTimeout(1100);
    expect(await ball(page)).toEqual(at);
    await expect(hud(page)).toHaveText(time!);
  });

  test('kéo làm bi lăn, nhả ra thì bi chậm dần', async ({ page }) => {
    await start(page);
    await dragFrom(page);
    await expect.poll(() => fromStart(page), SLOW).toBeGreaterThan(0.3);
    await page.mouse.up();
    await expect.poll(() => speed(page), SLOW).toBeLessThan(0.1);
  });

  test('giữ mũi tên, bấm Escape, thả phím, chơi tiếp: bi không tự lăn', async ({ page }) => {
    await start(page);
    await page.keyboard.down('ArrowRight');
    await page.keyboard.down('ArrowDown');
    await expect.poll(() => fromStart(page), SLOW).toBeGreaterThan(0.3);
    await page.keyboard.press('Escape');
    await expect(menu(page)).toBeVisible();
    await page.keyboard.up('ArrowRight');
    await page.keyboard.up('ArrowDown');
    await put(page, 0.5, 0.5);
    await resume(page);
    await ticks(page);
    expect(await fromStart(page)).toBe(0);
  });

  test('rơi hố thì bi về điểm xuất phát, đồng hồ chạy tiếp', async ({ page }) => {
    await start(page, 'medium');
    const { size, holes } = await maze(page);
    await put(page, (holes[0]! % size) + 0.5, Math.floor(holes[0]! / size) + 0.5);
    await expect(page.getByText('Bi rơi xuống hố, trở về điểm xuất phát')).toBeAttached(SLOW);
    await expect.poll(() => fromStart(page), SLOW).toBe(0);
    await ticks(page);
  });

  test('tới ô xanh thì thắng và lưu kỷ lục thời gian', async ({ page }) => {
    await start(page);
    await put(page, 6.5, 6.5);
    await expect(page.getByTestId('result-value')).toHaveText(/^\d+:\d\d$/, SLOW);
    await expect(page.getByRole('dialog')).toContainText('Kỷ lục mới');
  });

  test('tải lại trang giữa ván: bi và mê cung còn đúng', async ({ page }) => {
    await start(page);
    await put(page, 2.5, 3.5);
    await page.keyboard.press('Escape');
    await expect(menu(page)).toContainText('Ván này đã được lưu.');
    const before = await maze(page);
    await page.reload();
    await expect(canvas(page)).toBeVisible();
    expect(await maze(page)).toEqual(before);
    expect(await ball(page)).toEqual({ x: 2.5, y: 3.5, vx: 0, vy: 0 });
  });

  test('tải lại rồi Chơi lại từ đầu ngay lúc đếm ngược: vẫn hỏi trước khi bỏ ván', async ({ page }) => {
    await start(page);
    await put(page, 2.5, 3.5);
    await page.keyboard.press('Escape');
    await expect(menu(page)).toContainText('Ván này đã được lưu.');
    await page.reload();
    await expect(page.locator('.countdown')).toBeVisible();
    await page.keyboard.press('Escape');
    await button(page, 'Chơi lại từ đầu').click();
    await expect(page.getByRole('dialog', { name: 'Bỏ ván đang chơi?' })).toBeVisible();
  });

  test('ván dở hỏng: hiện màn lỗi, Bỏ ván này vào được ván mới', async ({ page }) => {
    await seedSave(page, {
      gameId: 'bi-me-cung', difficulty: 'easy', saveVersion: 1, value: 2000, updatedAt: 1,
      state: {
        maze: { size: 2, open: [3, 2, 1, 0], holes: [] },
        ball: { x: 99, y: 0.5, vx: 0, vy: 0 }, falling: 0, elapsedMs: 2000, rng: 1,
      },
    });
    await page.goto('/?seed=8#/bi-me-cung/choi');
    await button(page, 'Đã hiểu').click();
    await expect(page.getByText('Game gặp lỗi.')).toBeVisible();
    await expect(page.locator('canvas')).toHaveCount(0);
    await button(page, 'Bỏ ván này').click();
    await expect(canvas(page)).toBeVisible();
    await ticks(page);
  });

  test('mất context khi đang chơi: hiện màn lỗi; Thử lại thì bi và mê cung còn đúng', async ({ page }) => {
    await start(page);
    await put(page, 2.5, 3.5);
    const before = await maze(page);
    await page.evaluate(() => document.querySelector('canvas')!.getContext('webgl2')!
      .getExtension('WEBGL_lose_context')!.loseContext());
    await expect(page.getByText('Game gặp lỗi.')).toBeVisible(SLOW);
    await expect(page.locator('canvas')).toHaveCount(0);
    await button(page, 'Thử lại').click();
    await expect(canvas(page)).toBeVisible();
    expect(await maze(page)).toEqual(before);
    expect(await ball(page)).toEqual({ x: 2.5, y: 3.5, vx: 0, vy: 0 });
  });

  test('vào ra 8 lần: không còn canvas, mọi context đã mất, heap lệch dưới 10%, không có lỗi console', async ({ page, browserName }) => {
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
      await page.locator('a.card[href="#/bi-me-cung"]').first().click();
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
});

test.describe('máy cảm ứng', () => {
  test('lần đầu: bảng chọn hiện và đồng hồ chưa chạy', async ({ page }) => {
    await fakeSensor(page);
    await start(page);
    await expect(panel(page)).toBeVisible();
    await expect(button(page, 'Nghiêng máy')).toBeFocused();
    await page.waitForTimeout(1200);
    await expect(hud(page)).toHaveText('0:00');
  });

  test('chọn Kéo ngón tay: ván sau không hỏi lại', async ({ page }) => {
    await fakeSensor(page);
    await start(page);
    await button(page, 'Kéo ngón tay').click();
    await expect(panel(page)).toBeHidden();
    await ticks(page);
    await button(page, 'Tạm dừng').click();
    await button(page, 'Chơi lại từ đầu').click();
    await button(page, 'Bỏ ván').click();
    await ticks(page);
    await expect(panel(page)).toBeHidden();
    await expect(button(page, 'Dùng nghiêng máy')).toBeVisible();
    await expect(button(page, 'Đặt lại cân bằng')).toBeHidden();
  });

  test('chọn Nghiêng máy và được cấp quyền: nghiêng làm bi lăn, Đặt lại cân bằng làm lực về 0', async ({ page }) => {
    await fakeSensor(page, { permission: 'granted' });
    await start(page);
    await button(page, 'Nghiêng máy').click();
    await expect(panel(page)).toBeHidden();
    await ticks(page); // đã lấy mốc
    await tilt(page, 20, 20);
    await expect.poll(() => fromStart(page), SLOW).toBeGreaterThan(0.3);
    await button(page, 'Đặt lại cân bằng').click();
    await ticks(page); // mốc mới là tư thế đang nghiêng
    await put(page, 0.5, 0.5);
    await ticks(page);
    expect(await fromStart(page)).toBe(0);
  });

  test('từ chối quyền: có dòng báo, kéo vẫn chơi được, tải lại trang không hỏi lại', async ({ page }) => {
    await fakeSensor(page, { permission: 'denied' });
    await start(page);
    await button(page, 'Nghiêng máy').click();
    await expect(page.locator('.bi-me-cung-notice')).toContainText('Máy chưa cho phép dùng cảm biến');
    await expect(panel(page)).toBeHidden();
    await dragFrom(page);
    await expect.poll(() => fromStart(page), SLOW).toBeGreaterThan(0.3);
    await page.mouse.up();
    await page.reload();
    await expect(canvas(page)).toBeVisible();
    await ticks(page);
    await expect(panel(page)).toBeHidden();
  });

  test('không có số liệu cảm biến: sau 1 giây chuyển sang kéo', async ({ page }) => {
    await fakeSensor(page, { silent: true });
    await start(page);
    await button(page, 'Nghiêng máy').click();
    await expect(page.locator('.bi-me-cung-notice')).toContainText('Không đọc được cảm biến nghiêng', SLOW);
    await expect(panel(page)).toBeHidden();
    await ticks(page);
  });

  test('đã chọn nghiêng, tải lại trang mà cần một lần chạm: bảng chọn hiện lại', async ({ page }) => {
    await fakeSensor(page, { permission: 'needs-gesture' });
    await start(page);
    await button(page, 'Nghiêng máy').click();
    await ticks(page);
    await page.reload();
    await expect(panel(page)).toBeVisible(SLOW);
    await button(page, 'Nghiêng máy').click();
    await expect(panel(page)).toBeHidden();
    await ticks(page);
  });

  test('tạm dừng khi hộp hỏi quyền còn treo: cấp quyền xong vẫn dừng, đồng hồ không chạy', async ({ page }) => {
    await fakeSensor(page, { permission: 'pending' });
    await start(page);
    await button(page, 'Nghiêng máy').click();
    await page.keyboard.press('Escape');
    await expect(menu(page)).toBeVisible();
    await page.evaluate(() => (window as unknown as SensorWindow).grant());
    await expect(page.locator('.bi-me-cung-panel')).toBeHidden();
    await page.waitForTimeout(1200);
    await expect(menu(page)).toBeVisible();
    await expect(hud(page)).toHaveText('0:00');
    await resume(page);
    await ticks(page);
  });

  test('tạm dừng trước khi có số liệu: không lưu kéo, chơi tiếp vẫn được chọn', async ({ page }) => {
    await fakeSensor(page, { silent: true });
    await start(page);
    await button(page, 'Nghiêng máy').click();
    await page.keyboard.press('Escape');
    await expect(menu(page)).toBeVisible();
    await page.waitForTimeout(1200); // quá hạn chờ số liệu
    await resume(page);
    await expect(panel(page)).toBeVisible();
    await expect(page.locator('.bi-me-cung-notice')).toBeHidden();
  });

  test.describe('360×740', () => {
    test.use({ viewport: { width: 360, height: 740 } });

    test('bàn và nút dưới không chồng nhau, nút cao từ 44 px', async ({ page }) => {
      await fakeSensor(page);
      await start(page);
      await button(page, 'Nghiêng máy').click();
      await ticks(page);
      const box = async (l: ReturnType<Page['locator']>) => (await l.boundingBox())!;
      const frame = await box(page.locator('.bi-me-cung-frame'));
      const left = await box(button(page, 'Đặt lại cân bằng'));
      const right = await box(button(page, 'Dùng kéo ngón tay'));
      for (const b of [left, right]) {
        expect(b.height).toBeGreaterThanOrEqual(44);
        expect(b.y).toBeGreaterThanOrEqual(frame.y + frame.height);
        expect(b.y + b.height).toBeLessThanOrEqual(740);
        expect(b.x).toBeGreaterThanOrEqual(0);
        expect(b.x + b.width).toBeLessThanOrEqual(360);
      }
      expect(left.x + left.width).toBeLessThanOrEqual(right.x);
      expect(left.y).toBe(right.y);
    });
  });
});
