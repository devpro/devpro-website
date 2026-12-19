import type { Locator, Page } from '@playwright/test';
import { SitePage } from './SitePage.ts';

export class BlogPage extends SitePage {
  readonly years: Locator;
  readonly recentPosts: Locator;

  constructor(page: Page) {
    super(page);
    this.years = page.getByRole('heading', { name: 'Posts by year' });
    this.recentPosts = page.getByRole('heading', { name: 'Most recent posts' });
  }

  async goto(): Promise<void> {
    await super.goto('/blog/');
  }

  // queries the button role, because year links carry role="button" for Pico CSS styling
  year(year: number): Locator {
    return this.page.getByRole('main').getByRole('button', { name: String(year), exact: true });
  }

  // matches by text instead of accessible name, because the link wraps the entire card including date and excerpt
  post(title: string): Locator {
    return this.page.getByRole('main').getByRole('link').filter({ hasText: title }).first();
  }
}
