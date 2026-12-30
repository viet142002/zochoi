import { readdirSync, readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { expect, openGame, test } from './fixtures';

/** Thay Worker của trang: máy đi lần lượt các ô đã cho. */
const scripted = (page: Page, cells: number[]) => page.addInitScript((list) => {
  window.Worker = class {
    onmessage: ((e: MessageEvent) => void) | null = null;
    onerror = null;
    postMessage(m: { rng: number }) {
      setTimeout(() => this.onmessage?.(new MessageEvent('message', { data: { cell: list.shift(), rng: m.rng } })), 50);
    }
    terminate() {}
  } as unknown as typeof Worker;
}, cells);
const CORNER = [0, 2, 4, 6]; // O đi rời nhau, không cản X
const cell = (page: Page, i: number) => page.locator(`[data-cell="${i}"]`);
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const xs = (page: Page) => page.locator('.co-caro-x');
const os = (page: Page) => page.locator('.co-caro-o');
const dialog = (page: Page) => page.getByRole('dialog');

async function start(page: Page, machine: number[] = CORNER) {
  await scripted(page, machine);
  await openGame(page, 'co-caro');
  await expect(cell(page, 112)).toBeFocused();
}

/** X đặt lần lượt, chờ máy đáp sau mỗi nước trừ nước cuối. */
async function playX(page: Page, cells: number[], place: (i: number) => Promise<void>, replies = cells.length - 1) {
  for (const [n, i] of cells.entries()) {
    await place(i);
    await expect(xs(page)).toHaveCount(n + 1);
    if (n < replies) await expect(os(page)).toHaveCount(n + 1);
  }
}

const tapTwice = (page: Page) => async (i: number) => {
  await cell(page, i).tap();
  await cell(page, i).tap();
};

test('thắng bằng chạm: bảng kết quả báo thắng và chuỗi 1 trận', async ({ page }) => {
  await start(page);
  await playX(page, [108, 109, 110, 111, 112], tapTwice(page));
  await expect(dialog(page)).toContainText('Thắng rồi!');
  await expect(page.getByTestId('result-value')).toHaveText('1 trận thắng liên tiếp');
});

test('thắng chỉ bằng bàn phím', async ({ page }) => {
  await start(page);
  let first = true;
  await playX(page, [112, 111, 110, 109, 108], async () => {
    if (!first) await page.keyboard.press('ArrowLeft');
    first = false;
    await page.keyboard.press('Enter');
  });
  await expect(dialog(page)).toContainText('Thắng rồi!');
});

test('bấm nút Đặt quân bằng Enter rồi vẫn dùng tiếp được mũi tên', async ({ page }) => {
  await start(page);
  await cell(page, 112).click();
  await button(page, 'Đặt quân').focus();
  await page.keyboard.press('Enter');
  await expect(os(page)).toHaveCount(1);
  await expect(button(page, 'Đặt quân')).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(cell(page, 112)).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(cell(page, 113)).toHaveClass(/co-caro-x/);
});

test('thua thì chuỗi hiện tại về 0', async ({ page }) => {
  await start(page, [0, 1, 2, 3, 4]);
  await playX(page, [210, 212, 214, 180, 182], tapTwice(page), 5);
  await expect(dialog(page)).toContainText('Thua rồi');
  await expect(page.getByTestId('result-value')).toHaveText('0 trận thắng liên tiếp');
});

test('kéo chuột từ ô này sang ô khác không ngắm, không đặt', async ({ page }) => {
  await start(page);
  await cell(page, 112).dragTo(cell(page, 116));
  await expect(page.locator('.co-caro-aim')).toHaveCount(0);
  await expect(xs(page)).toHaveCount(0);
});

test('Chơi lại từ đầu giữa ván: hộp xác nhận nói tính một trận thua', async ({ page }) => {
  await start(page);
  await tapTwice(page)(112);
  await button(page, 'Tạm dừng').click();
  await button(page, 'Chơi lại từ đầu').click();
  await expect(page.getByText('Ván này tính là một trận thua ở mức Dễ. Chuỗi thắng hiện tại về 0.')).toBeVisible();
});

test('Chơi lại từ đầu khi chưa đặt quân thì không hỏi', async ({ page }) => {
  await start(page);
  await button(page, 'Tạm dừng').click();
  await button(page, 'Chơi lại từ đầu').click();
  await expect(button(page, 'Tạm dừng')).toBeEnabled();
  await expect(page.getByText(/tính là một trận thua/)).toBeHidden();
});

/** Số nước đã ghi vào IndexedDB; chờ số này trước khi tải lại. */
const savedMoves = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<number>((done, fail) => {
        const open = indexedDB.open('zochoi');
        open.onerror = () => fail(open.error);
        open.onsuccess = () => {
          const all = open.result.transaction('saves').objectStore('saves').getAll();
          all.onsuccess = () => {
            open.result.close();
            done((all.result[0] as { state: { moves: number[] } } | undefined)?.state.moves.length ?? 0);
          };
        };
      }),
  );

test('tải lại trang giữa ván thì bàn còn đúng', async ({ page }) => {
  await start(page);
  await tapTwice(page)(112);
  await expect.poll(() => savedMoves(page)).toBe(2);
  await page.reload();
  await expect(cell(page, 112)).toHaveClass(/co-caro-x/);
  await expect(cell(page, 0)).toHaveClass(/co-caro-o/);
  await expect(xs(page)).toHaveCount(1);
});

const scrolls = (page: Page) =>
  page.evaluate(() => {
    const root = document.scrollingElement!;
    return root.scrollHeight > root.clientHeight || root.scrollWidth > root.clientWidth;
  });

test.describe('360×640', () => {
  test.use({ viewport: { width: 360, height: 640 } });
  test('màn 360x640: thấy đủ 225 ô và nút Đặt quân, không cuộn, ô rộng từ 23 px, nút cao từ 44 px', async ({ page }) => {
    await start(page);
    await expect(page.getByRole('gridcell')).toHaveCount(225);
    for (const i of [0, 14, 210, 224]) await expect(cell(page, i)).toBeInViewport({ ratio: 1 });
    await expect(button(page, 'Đặt quân')).toBeInViewport({ ratio: 1 });
    expect(await scrolls(page)).toBe(false);
    const widths = await page.getByRole('gridcell').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().width));
    expect(Math.min(...widths)).toBeGreaterThanOrEqual(23);
    expect((await button(page, 'Đặt quân').boundingBox())!.height).toBeGreaterThanOrEqual(44);
  });
});

test.describe('1280×800', () => {
  test.use({ viewport: { width: 1280, height: 800 } });
  test('màn 1280x800: bàn không vượt khỏi vùng chơi', async ({ page }) => {
    await start(page);
    const stage = (await page.getByTestId('stage').boundingBox())!;
    const board = (await page.getByRole('grid').boundingBox())!;
    const place = (await button(page, 'Đặt quân').boundingBox())!;
    expect(board.x).toBeGreaterThanOrEqual(stage.x);
    expect(board.y).toBeGreaterThanOrEqual(stage.y);
    expect(board.x + board.width).toBeLessThanOrEqual(stage.x + stage.width + 0.5);
    expect(place.y + place.height).toBeLessThanOrEqual(stage.y + stage.height + 0.5);
    expect(await scrolls(page)).toBe(false);
  });
});

test.describe('tiếng Anh, giao diện tối', () => {
  test.use({ locale: 'en-US', colorScheme: 'dark' });
  test('tiếng Anh và giao diện tối: nút ghi Place, quân X màu #FF8A7A', async ({ page }) => {
    await start(page);
    await tapTwice(page)(112);
    await expect(button(page, 'Place')).toBeVisible();
    await expect(cell(page, 112)).toHaveCSS('color', 'rgb(255, 138, 122)');
    await expect(cell(page, 0)).toHaveAccessibleName('Row 1, column 1, computer’s O, last move');
  });
});

test('worker thật ở mức Khó: máy đặt O trong 5 giây, không có lỗi trên console', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  await openGame(page, 'co-caro', { difficulty: 'hard', seed: 1 });
  await cell(page, 112).click();
  await cell(page, 112).click();
  await expect(page.getByRole('gridcell', { name: /quân O của máy/ })).toHaveCount(1, { timeout: 5000 });
  expect(errors).toEqual([]);
});

test.describe('offline', () => {
  test.use({ serviceWorkers: 'allow' });
  test('mất mạng vẫn đánh được với máy @sw', async ({ page, context }) => {
    await page.goto('/');
    await expect(page.getByText('Sẵn sàng offline')).toBeVisible();
    await context.setOffline(true);
    await page.reload();
    await openGame(page, 'co-caro');
    await cell(page, 112).click();
    await cell(page, 112).click();
    await expect(os(page)).toHaveCount(1);
  });

  test('hai tab: tab A cập nhật, tab B đang đánh dở vẫn đánh được với máy @sw', async ({ page, context, site }) => {
    await page.goto('/');
    await expect(page.getByText('Sẵn sàng offline')).toBeVisible();
    const b = await context.newPage();
    await openGame(b, 'co-caro');
    await tapTwice(b)(112);
    await expect(os(b)).toHaveCount(1);

    // Bản mới: chunk của game (và worker, nếu là file riêng) đổi tên, file cũ không còn trên máy chủ.
    let sw = readFileSync('dist-test/sw.js', 'utf8');
    for (const file of readdirSync('dist-test/assets').filter((f) => /^(co-caro|worker)-.*\.js$/.test(f))) {
      const next = file.replace('.js', '-v2.js');
      sw = sw.replaceAll(file, next);
      site.override(`/assets/${next}`, readFileSync(`dist-test/assets/${file}`, 'utf8'));
      site.override(`/assets/${file}`, null);
    }
    site.override('/sw.js', `${sw}\n//v2`);
    await page.evaluate(async () => void (await (await navigator.serviceWorker.getRegistration())!.update()));
    await page.evaluate(() => ((window as { marker?: boolean }).marker = true));
    await button(page, 'Cập nhật').click();
    await page.waitForFunction(() => !(window as { marker?: boolean }).marker);
    await expect(page.getByText('Sẵn sàng offline')).toBeVisible();

    // Tạm dừng dừng worker; nước sau tạo worker mới.
    await button(b, 'Tạm dừng').click();
    await button(b, 'Chơi tiếp').click();
    await tapTwice(b)(0);
    await expect(os(b)).toHaveCount(2);
    await expect(b.getByRole('alert')).toBeHidden();
  });
});
