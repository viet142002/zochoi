import { expect, test as base, type Page } from '@playwright/test';
import type { Difficulty, GameRecord, GameSave } from '../src/core/types';
import { startServer } from './static-server';

export const test = base.extend<{ site: Awaited<ReturnType<typeof startServer>> }>({
  site: async ({}, use) => {
    const site = await startServer('dist-test');
    await use(site);
    await site.close();
  },
  baseURL: async ({ site }, use) => {
    await use(site.url);
  },
});

const levels: Record<Difficulty, number> = { easy: 0, medium: 1, hard: 2 };

/** Vào ván qua giao diện; hạt giống cố định. */
export async function openGame(page: Page, id: string, o: { difficulty?: Difficulty; seed?: number } = {}): Promise<void> {
  await page.goto(`/?seed=${o.seed ?? 1}#/${id}`);
  await page.getByRole('radio').nth(levels[o.difficulty ?? 'easy']).check();
  await page.getByRole('button', { name: /^(Chơi|Play)$/ }).click();
  const gotIt = page.getByRole('button', { name: /^(Đã hiểu|Got it)$/ });
  await expect(gotIt.or(page.getByTestId('hud-pause'))).toBeVisible();
  if (await gotIt.isVisible()) await gotIt.click();
}

/** Ghi thẳng một mục vào IndexedDB rồi tải lại trang. Trang phải đang ở web. */
export async function seed(page: Page, store: 'records' | 'saves', value: GameRecord | GameSave): Promise<void> {
  await expect(page.locator('#app')).not.toBeEmpty(); // web đã tạo xong database
  await page.evaluate(
    ([store, value]) =>
      new Promise<void>((done, fail) => {
        const open = indexedDB.open('zochoi');
        open.onerror = () => fail(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction(store, 'readwrite');
          tx.objectStore(store).put(value);
          tx.onerror = () => fail(tx.error);
          tx.oncomplete = () => {
            open.result.close();
            done();
          };
        };
      }),
    [store, value] as const,
  );
  await page.reload();
}

export const seedSave = (page: Page, save: GameSave): Promise<void> => seed(page, 'saves', save);

/** Game 3D cần WebGL2; trình duyệt test không có thì bỏ qua. */
export async function skipWithoutWebGL2(page: Page): Promise<void> {
  const ok = await page.evaluate(() => !!document.createElement('canvas').getContext('webgl2'));
  base.skip(!ok, 'trình duyệt test không có WebGL2');
}

export { expect } from '@playwright/test';
