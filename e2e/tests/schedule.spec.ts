import { expect, test } from '../fixtures.ts';

function dayBefore(day: string): string {
  return new Date(Date.parse(day) - 86_400_000).toISOString().slice(0, 10);
}

// uses a page of its own, so that the rules stay tested when every post of the site is published
test('the script shows the content of the day without a new build', async ({ page, ui: { schedule } }) => {
  await page.route('**/schedule-sample/', (route) => route.fulfill({
    contentType: 'text/html',
    body: `<script src="/scripts/schedule.js" defer></script><body data-page-publish="2031-01-02">
      <ul data-limit="2">
        <li data-publish="2031-01-03" hidden>third</li><li data-publish="2031-01-02" hidden>second</li><li>first</li><li>oldest</li>
      </ul>
      <p><span data-scheduled="2031-01-02 2031-01-03">0</span> post<span data-plural>s</span></p></body>`,
  }));
  const days: [string, string[], string, number][] = [
    ['2031-01-01', ['first', 'oldest'], '0 posts', 1],
    ['2031-01-02', ['second', 'first'], '1 post', 0],
    ['2031-01-03', ['third', 'second'], '2 posts', 0],
  ];
  for (const [day, items, count, noindex] of days) {
    await schedule.setDay(day);
    await schedule.goto('/schedule-sample/');
    await expect(page.getByRole('listitem'), day).toHaveText(items);
    await expect(page.getByRole('paragraph'), day).toHaveText(count, { useInnerText: true });
    await expect(schedule.robots, day).toHaveCount(noindex);
  }
});

test('a scheduled post appears in the lists on its day', async ({ page, ui: { home, schedule } }) => {
  const [post] = await schedule.scheduledPosts();
  test.skip(!post, 'no post is scheduled');

  await schedule.setDay(dayBefore(post.day));
  await home.goto();
  await expect(home.postLinks()).toHaveCount(3);
  await expect(schedule.link(post.url)).toHaveCount(0);
  await schedule.goto('/blog/');
  await expect(schedule.visibleCards()).toHaveCount(10);
  await expect(schedule.link(post.url)).toHaveCount(0);

  await schedule.setDay(post.day);
  await home.goto();
  await expect(home.postLinks()).toHaveCount(3);
  await expect(home.postLinks().first()).toHaveText(post.title);
  await schedule.goto('/blog/');
  await expect(schedule.visibleCards()).toHaveCount(10);
  await expect(schedule.link(post.url)).toHaveCount(1);
  await schedule.link(post.url).click();
  await expect(page).toHaveURL(post.url);
  await expect(schedule.robots).toHaveCount(0);
});

test('the search finds a scheduled post from its day only', async ({ page, ui: { schedule, search } }) => {
  const [post] = await schedule.scheduledPosts();
  test.skip(!post, 'no post is scheduled');
  const result = page.locator(`.pagefind-ui__result a[href="${post.url}"]`);

  await schedule.setDay(dayBefore(post.day));
  await search.goto();
  await search.search(post.title);
  // waits for the end of the search, so that an empty page does not pass for a filtered one
  await expect(page.locator('.pagefind-ui__message')).toContainText(/result/i);
  await expect(result).toHaveCount(0);

  await schedule.setDay(post.day);
  await search.goto();
  await search.search(post.title);
  await expect(result.first()).toBeVisible();
});

test('the feed and the sitemap leave out the scheduled posts', async ({ request, ui: { schedule } }) => {
  const posts = await schedule.scheduledPosts();
  for (const file of ['/feed.xml', '/sitemap.xml']) {
    const text = await (await request.get(file)).text();
    for (const post of posts) expect(text, file).not.toContain(post.url);
  }
});

test('a post added to a path in advance appears there from its day', async ({ page, ui: { schedule } }) => {
  await schedule.goto('/paths/');
  const paths = await page.locator('.card-link').evaluateAll((cards) => cards.map((card) => card.getAttribute('href') ?? ''));
  let checked = 0;
  for (const path of paths) {
    const steps = await schedule.pathSteps(path);
    for (const { day } of steps.filter((step) => step.day)) {
      for (const today of [dayBefore(day), day]) {
        await schedule.setDay(today);
        await schedule.goto(path);
        const titles = steps.filter((step) => step.day <= today).map((step) => step.title);
        await expect(schedule.visiblePathLinks(), `${path} on ${today}`).toHaveText(titles);
      }
      checked++;
    }
  }
  test.skip(checked === 0, 'no post of a path is scheduled');
});

test('a path and its links between posts follow the day', async ({ page, ui: { schedule } }) => {
  await schedule.goto('/paths/');
  const [path] = await page.locator('.card-link[data-publish]').evaluateAll((cards) => cards.map((card) => ({
    day: card.getAttribute('data-publish') ?? '',
    url: card.getAttribute('href') ?? '',
  })));
  test.skip(!path, 'no path is scheduled');
  const steps = await schedule.pathSteps(path.url);
  const nav = page.locator('.path-nav').filter({ has: page.locator(`a[href="${path.url}"]`) });

  await schedule.setDay(dayBefore(path.day));
  await schedule.goto('/paths/');
  await expect(schedule.link(path.url)).toHaveCount(0);

  for (const today of new Set([path.day, ...steps.map((step) => step.day).filter((day) => day > path.day)])) {
    await schedule.setDay(today);
    const visible = steps.filter((step) => step.day <= today);
    await schedule.goto('/paths/');
    await expect(schedule.link(path.url), today).toContainText(visible.length === 1 ? /\b1 post$/ : `${visible.length} posts`, { useInnerText: true });
    if (visible.length === 1) {
      await schedule.goto(visible[0].url);
      await expect(schedule.title).toBeVisible();
      await expect(nav.filter({ visible: true })).toHaveCount(0);
      continue;
    }
    for (const [index, step] of visible.entries()) {
      await schedule.goto(step.url);
      const links = nav.locator('[rel]').filter({ visible: true });
      const [previous, next] = [visible[index - 1], visible[index + 1]];
      const texts = [previous && `Previous: ${previous.title}`, next && `Next: ${next.title}`].filter(Boolean);
      await expect(nav, `${step.url} on ${today}`).toContainText(`Part ${index + 1} of ${visible.length}`);
      await expect(links, `${step.url} on ${today}`).toHaveText(texts);
    }
  }
});
