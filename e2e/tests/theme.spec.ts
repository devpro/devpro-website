import { expect, test } from '../fixtures.ts';

test('theme defaults to dark, switches to light, and persists across navigation', async ({ ui: { home, blog } }) => {
  await home.goto();
  await expect(home.root).toHaveAttribute('data-theme', 'dark');
  await home.switchTheme();
  await expect(home.root).toHaveAttribute('data-theme', 'light');
  await blog.goto();
  await expect(blog.root).toHaveAttribute('data-theme', 'light');
});

// prevents a dark flash on each page for visitors of the light theme
test('saved theme applies before the body renders', async ({ page, ui: { home } }) => {
  await page.addInitScript(() => {
    localStorage.setItem('theme', 'light');
    new MutationObserver((_, observer) => {
      if (!document.body) return;
      observer.disconnect();
      document.documentElement.dataset.themeAtBody = document.documentElement.dataset.theme ?? 'none';
    }).observe(document, { childList: true, subtree: true });
  });
  await home.goto();
  await expect(home.root).toHaveAttribute('data-theme-at-body', 'light');
});
