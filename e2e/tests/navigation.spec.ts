import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '../fixtures.ts';

const menu = [['Blog', '/blog/'], ['Paths', '/paths/'], ['Projects', '/projects/'], ['Services', '/services/']] as const;
const footer = [['About', '/about/'], ['Talks', '/talks/'], ['News', '/news/'], ['Legal Mentions', '/legal-mentions/']] as const;

test('home page shows welcome heading, recent posts, and latest news', async ({ ui: { home } }) => {
  await home.goto();
  await expect(home.welcome).toBeVisible();
  await expect(home.postLinks()).toHaveCount(3);
  await expect(home.latestNews.getByRole('link').first()).toBeVisible();
  await expect(home.breadcrumb).toHaveCount(0);
});

for (const [title, path] of menu) {
  test(`top menu opens ${title} and marks it as current`, async ({ page, ui: { home, site } }) => {
    await home.goto();
    await home.openFromMenu(title);
    await expect(page).toHaveURL(path);
    await expect(site.title).toContainText(title, { ignoreCase: true });
    await expect(site.breadcrumb).toContainText(title, { ignoreCase: true });
    await expect(site.menuLink(title)).toHaveAttribute('aria-current', 'page');
  });
}

for (const [label, path] of footer) {
  test(`footer opens ${label}`, async ({ page, ui: { home, site } }) => {
    await home.goto();
    await home.footerLink(label).click();
    await expect(page).toHaveURL(path);
    await expect(site.title).toBeVisible();
  });
}

// inspects the meta refresh target instead of following it, because the redirect points to the production domain
test('moved page redirects to its new URL', async ({ request }) => {
  const moved = await (await request.get('/choosing-a-minio-container-image/')).text();
  expect(moved).toContain('url=https://devpro.fr/minio-container-images-gone-best-alternatives-2025/');
  expect((await request.get('/minio-container-images-gone-best-alternatives-2025/')).ok()).toBe(true);
});

// protects the links to the guides, which the learning paths replace
test('guides redirect to the learning paths', async ({ request }) => {
  for (const [origin, destination] of [['/guides/', '/paths/'], ['/guide/container-images/', '/paths/secure-containers-and-dependencies/']]) {
    expect(await (await request.get(origin)).text(), origin).toContain(`url=https://devpro.fr${destination}"`);
    expect((await request.get(destination)).ok(), destination).toBe(true);
  }
});

// catches stale legacy redirects when a post title changes its URL slug
test('legacy blog redirects point to existing pages', async ({ request }) => {
  const rules = readFileSync(join(import.meta.dirname, '../../legacy/blog-bertrand-thomas/.htaccess'), 'utf8');
  const paths = [...rules.matchAll(/ https:\/\/devpro\.fr(\S+) \[R=301/g)].map((match) => match[1]);
  expect(paths.length).toBeGreaterThan(18);
  for (const path of paths) {
    expect((await request.get(path, { maxRedirects: 0 })).status(), path).toBe(200);
  }
});

test('sitemap lists existing pages and excludes redirects', async ({ request }) => {
  const sitemap = await (await request.get('/sitemap.xml')).text();
  const paths = [...sitemap.matchAll(/<loc>https:\/\/devpro\.fr([^<]*)<\/loc>/g)].map((match) => match[1]);
  expect(paths).toEqual(expect.arrayContaining(['/', '/about/', '/new-devpro-website-is-live/', '/paths/', '/paths/kubernetes-on-azure/']));
  expect(paths).not.toContain('/choosing-a-minio-container-image/');
  expect(sitemap.match(/<lastmod>\d{4}-\d{2}-\d{2}T[^<]+<\/lastmod>/g)).toHaveLength(paths.length);
  for (const path of paths) {
    expect((await request.get(path, { maxRedirects: 0 })).status(), path).toBe(200);
  }
});

test('site serves feed.xml, sitemap.xml, and robots.txt', async ({ request }) => {
  for (const path of ['/feed.xml', '/sitemap.xml', '/robots.txt']) {
    expect((await request.get(path)).ok(), path).toBe(true);
  }
});

// keeps the site compliant with the SIL Open Font License, which requires its text with each copy of a font
test('site serves the license of each font', async ({ request }) => {
  for (const font of ['montserrat', 'jetbrains-mono']) {
    expect((await request.get(`/fonts/${font}.woff2`)).ok(), font).toBe(true);
    expect(await (await request.get(`/fonts/${font}-license.txt`)).text(), font).toContain('SIL OPEN FONT LICENSE Version 1.1');
  }
});
