import { expect, test } from '../fixtures.ts';

test('the theme starts dark, switches to light and stays light on the next page', async ({ ui: { home, blog } }) => {
  await home.goto();
  await expect(home.root).toHaveAttribute('data-theme', 'dark');
  await home.switchTheme();
  await expect(home.root).toHaveAttribute('data-theme', 'light');
  await blog.goto();
  await expect(blog.root).toHaveAttribute('data-theme', 'light');
});
