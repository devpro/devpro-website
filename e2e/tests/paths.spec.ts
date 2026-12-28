import { expect, test } from '../fixtures.ts';

const title = 'Secure containers and dependencies';

test('a reader follows a learning path from post to post', async ({ page, ui: { site } }) => {
  await site.goto('/paths/');
  await page.getByRole('main').getByRole('link').filter({ hasText: title }).click();
  await expect(page).toHaveURL('/paths/secure-containers-and-dependencies/');
  await expect(site.title).toHaveText(title);
  await expect(site.menuLink('Paths')).toHaveAttribute('aria-current', 'true');

  await page.getByRole('main').getByRole('listitem').getByRole('link', { name: /siren's call/ }).click();
  const steps = page.getByRole('navigation', { name: `Learning path: ${title}` });
  await expect(steps).toContainText(/Part 1 of \d/);
  await expect(steps.getByRole('link', { name: /Previous/ })).toHaveCount(0);
  await steps.getByRole('link', { name: /Next/ }).click();
  await expect(page).toHaveURL('/minio-container-images-gone-best-alternatives-2025/');
  await expect(steps).toContainText(/Part 2 of \d/);
  await steps.getByRole('link', { name: title }).click();
  await expect(page).toHaveURL('/paths/secure-containers-and-dependencies/');
});

test('a post outside the paths has no path navigation', async ({ page, ui: { site } }) => {
  await site.goto('/new-devpro-website-is-live/');
  await expect(site.title).toBeVisible();
  await expect(page.getByRole('navigation', { name: /Learning path/ })).toHaveCount(0);
});
