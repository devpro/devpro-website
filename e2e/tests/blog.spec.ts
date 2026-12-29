import { expect, test } from '../fixtures.ts';

test('blog lists posts by year and opens a post', async ({ page, ui: { home, blog } }) => {
  await home.goto();
  await home.openAllPosts();
  await expect(blog.title).toHaveText('Blog');
  await expect(blog.years).toBeVisible();
  await expect(blog.recentPosts).toBeVisible();

  // opens the year first, because newer posts push this one out of the recent list
  await blog.year(2025).click();
  await blog.post('New DevPro website is live!').click();
  await expect(page).toHaveURL('/new-devpro-website-is-live/');
  await expect(blog.title).toHaveText('New DevPro website is live!');
  await expect(blog.breadcrumb.getByRole('link', { name: 'Blog' })).toBeVisible();
});

test('year archive lists only posts from that year', async ({ page, ui: { blog } }) => {
  await blog.goto();
  await blog.year(2017).click();
  await expect(page).toHaveURL('/blog/2017/');
  await expect(blog.post('Puppet')).toBeVisible();
  await expect(blog.page.getByRole('main').getByRole('link').filter({ hasText: 'Eleventy' })).toHaveCount(0);
});

test('post code blocks display a copy button', async ({ ui: { site } }) => {
  await site.goto('/easily-configure-http-redirects-in-eleventy-for-static-sites/');
  await expect(site.page.locator('pre').first()).toBeVisible();
  await expect(site.page.getByRole('button', { name: /copy/i }).first()).toBeVisible();
});

test('copy button reports clipboard failure', async ({ page, ui: { site } }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('refused')) } });
  });
  await site.goto('/easily-configure-http-redirects-in-eleventy-for-static-sites/');
  await page.getByRole('button', { name: 'Copy code to clipboard' }).first().click();
  await expect(page.getByRole('button', { name: 'Copy failed' })).toBeVisible();
});

test('post images load with a non-zero width', async ({ ui: { site } }) => {
  await site.goto('/minio-container-images-gone-best-alternatives-2025/');
  const image = site.page.getByRole('img', { name: 'Docker Hub Search for MinIO' });
  await expect(image).toBeVisible();
  expect(await image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
});

// prevents nested links inside a post card, which close the outer anchor early and break the click target
test('post card excerpts contain no links', async ({ ui: { site } }) => {
  for (const year of [2019, 2020, 2021, 2023]) {
    await site.goto(`/blog/${year}/`);
    await expect(site.page.locator('article small').first()).toBeVisible();
    await expect(site.page.locator('article small a')).toHaveCount(0);
  }
});
