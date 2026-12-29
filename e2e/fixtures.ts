import { test as base, expect, type Page } from '@playwright/test';
import { BlogPage, HomePage, SchedulePage, SearchPage, SitePage } from './pages/index.ts';

export function pagesOf(page: Page) {
  return {
    site: new SitePage(page),
    home: new HomePage(page),
    blog: new BlogPage(page),
    schedule: new SchedulePage(page),
    search: new SearchPage(page),
  };
}

export type Pages = ReturnType<typeof pagesOf>;

export const test = base.extend<{ ui: Pages }>({
  page: async ({ page }, use) => {
    // blocks every other site, so that the statistics, the videos and the slides never slow down or change a test
    await page.route((url) => url.hostname !== '127.0.0.1', (route) => route.abort());
    await use(page);
  },
  ui: async ({ page }, use) => {
    await use(pagesOf(page));
  },
});

export { expect };
