import type { Locator, Page } from '@playwright/test';
import { SitePage } from './SitePage.ts';

export interface ScheduledPost {
  day: string;
  title: string;
  url: string;
}

export class SchedulePage extends SitePage {
  readonly robots: Locator;

  constructor(page: Page) {
    super(page);
    this.robots = page.locator('meta[name="robots"][content="noindex"]');
  }

  // moves the browser to noon of a day, because a post appears at the start of its day
  async setDay(day: string): Promise<void> {
    await this.page.clock.setFixedTime(new Date(`${day}T12:00:00Z`));
  }

  // reads the posts that the build marked as scheduled, from the earliest
  async scheduledPosts(): Promise<ScheduledPost[]> {
    await this.goto('/blog/');
    const posts = await this.page.locator('.card-link[data-publish]').evaluateAll((cards) => cards.map((card) => ({
      day: card.getAttribute('data-publish') ?? '',
      title: card.querySelector('h3')?.textContent ?? '',
      url: card.getAttribute('href') ?? '',
    })));
    return posts.reverse();
  }

  // reads every post of a path, with an empty day for the posts that the build found published
  async pathSteps(path: string): Promise<ScheduledPost[]> {
    await this.goto(path);
    return this.page.locator('.path-steps > li').evaluateAll((steps) => steps.map((step) => ({
      day: step.getAttribute('data-publish') ?? '',
      title: step.querySelector('a')?.textContent ?? '',
      url: step.querySelector('a')?.getAttribute('href') ?? '',
    })));
  }

  visiblePathLinks(): Locator {
    return this.page.locator('.path-steps > li').filter({ visible: true }).getByRole('link');
  }

  link(url: string): Locator {
    return this.page.getByRole('main').locator(`a[href="${url}"]`).filter({ visible: true });
  }

  visibleCards(): Locator {
    return this.page.locator('.card-link').filter({ visible: true });
  }
}
