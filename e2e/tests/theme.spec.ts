import { expect, test } from '../fixtures.ts';

test('theme defaults to dark, switches to light, and persists across navigation', async ({ ui: { home, blog } }) => {
  await home.goto();
  await expect(home.root).toHaveAttribute('data-theme', 'dark');
  await home.switchTheme();
  await expect(home.root).toHaveAttribute('data-theme', 'light');
  await blog.goto();
  await expect(blog.root).toHaveAttribute('data-theme', 'light');
});
