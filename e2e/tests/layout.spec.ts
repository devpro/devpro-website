import { expect, test } from '../fixtures.ts';
import { pageTypes } from '../pages/index.ts';

for (const width of [320, 390, 768, 1440, 1920]) {
  test(`pages fit a ${width}px wide screen`, async ({ page, ui: { site } }) => {
    await page.setViewportSize({ width, height: 800 });
    for (const [, path] of pageTypes) {
      await site.goto(path);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, path).toBeLessThanOrEqual(0);
    }
  });
}

// prevents the quirks mode of browsers, which ignores parts of the stylesheet
test('pages render in standards mode', async ({ page, ui: { site } }) => {
  await site.goto('/');
  expect(await page.evaluate(() => document.compatMode)).toBe('CSS1Compat');
});

test('body text stays at 16px on a large screen', async ({ page, ui: { site } }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await site.goto('/about/');
  await expect(page.locator('body')).toHaveCSS('font-size', '16px');
});

// prevents a thin column between two large margins, and a content that moves from one page to the next
for (const [width, minimum] of [[1440, 1300], [1920, 1300]] as const) {
  test(`every page has the same content width on a ${width}px wide screen`, async ({ page, ui: { site } }) => {
    await page.setViewportSize({ width, height: 900 });
    await site.goto('/');
    const home = await page.locator('main > div').boundingBox();
    expect(home?.width).toBeGreaterThanOrEqual(minimum);
    for (const [, path] of pageTypes) {
      await site.goto(path);
      const box = await page.locator('main > div').boundingBox();
      expect([box?.x, box?.width], path).toEqual([home?.x, home?.width]);
    }
  });
}

test('top menu is visible on a phone', async ({ page, ui: { site } }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await site.goto('/');
  for (const title of ['Blog', 'Guides', 'Projects', 'Services']) {
    await expect(site.menuLink(title)).toBeInViewport({ ratio: 1 });
  }
});

test('code block names its language and keeps the copy button in place while code scrolls', async ({ page, ui: { site } }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await site.goto('/bulk-unlist-old-nuget-package-versions/');
  const block = page.locator('.code-block').first();
  await expect(block).toHaveAttribute('data-language', 'PowerShell');
  const copy = block.getByRole('button', { name: 'Copy code to clipboard' });
  const before = await copy.boundingBox();
  expect(await block.locator('pre').evaluate((pre) => { pre.scrollLeft = 200; return pre.scrollLeft; })).toBeGreaterThan(0);
  expect((await copy.boundingBox())?.x).toBe(before?.x);
});
