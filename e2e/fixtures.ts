import { test as base } from '@playwright/test';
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

export { expect } from '@playwright/test';
