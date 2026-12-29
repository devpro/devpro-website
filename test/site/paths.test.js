import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { mock, test } from 'node:test';
import Eleventy from '@11ty/eleventy';
import { load } from 'js-yaml';
import configureEleventy from '../../eleventy.config.js';

const paths = load(readFileSync('src/_data/paths.yaml', 'utf8'));
const days = new Map(readdirSync('src/posts', { recursive: true })
  .filter(file => file.endsWith('.md'))
  .map(file => basename(file, '.md'))
  .map(file => [file.slice(11), file.slice(0, 10)]));

// builds the real site as if it was another day, so that the tests stay useful when every post is published
async function buildOn(day) {
  mock.timers.enable({ apis: ['Date'], now: new Date(`${day}T12:00:00Z`) });
  try {
    const site = new Eleventy('src', '_site', {
      configPath: false,
      quietMode: true,
      config: eleventyConfig => {
        // sets the folder here, because Eleventy ignores the returned one without a configuration file
        eleventyConfig.setLayoutsDirectory('_layouts');
        configureEleventy(eleventyConfig);
        // skips the search index, because it reads the files of a real build
        eleventyConfig.events.removeAllListeners('eleventy.after');
      }
    });
    const pages = await site.toJSON();
    return new Map(pages.map(page => [page.url, page.content]));
  } finally {
    mock.timers.reset();
  }
}

// gives the day of each post in the page of a path, and nothing for a visible post
function stepDays(html) {
  const list = html.split('<ol class="path-steps">')[1].split('</ol>')[0];
  return [...list.matchAll(/<li([^>]*)>/g)].map(([, attributes]) => {
    const day = /data-publish="([^"]+)"/.exec(attributes)?.[1];
    assert.equal(/\bhidden\b/.test(attributes), Boolean(day), attributes);
    return day;
  });
}

test('every post of a path is in its page, and hidden when its day is in the future', async () => {
  const scheduled = paths.flatMap(path => path.posts.map(({ name }) => days.get(name))).sort((a, b) => a.localeCompare(b));
  const middle = scheduled[Math.floor(scheduled.length / 2)];
  for (const today of ['2000-01-01', middle, '2999-01-01']) {
    const pages = await buildOn(today);
    for (const { slug, posts } of paths) {
      const expected = posts.map(({ name }) => days.get(name)).map(day => (day > today ? day : undefined));
      assert.deepEqual(stepDays(pages.get(`/paths/${slug}/`)), expected, `${slug} on ${today}`);
    }
  }
});

test('a path is in the list and in the sitemap from the day of its first post', async () => {
  for (const { slug, posts } of paths) {
    const [first] = posts.map(({ name }) => days.get(name)).sort((a, b) => a.localeCompare(b));
    const pages = await buildOn(first);
    const url = `/paths/${slug}/`;
    const card = pages.get('/paths/').split(`<a href="${url}"`)[1].split('</a>')[0];
    assert.doesNotMatch(card.split('>')[0], /hidden/, slug);
    assert.match(card, /\b1(<\/span>)? post<span [^>]*hidden/, slug);
    assert.ok(pages.get('/sitemap.xml').includes(url), slug);
  }
});

test('a path whose posts are all in the future is hidden in the list, and absent from the sitemap and the feed', async () => {
  for (const [today, visible] of [['2000-01-01', false], ['2999-01-01', true]]) {
    const pages = await buildOn(today);
    for (const { slug } of paths) {
      const url = `/paths/${slug}/`;
      const [, attributes] = new RegExp(`<a href="${url}"([^>]*)>`).exec(pages.get('/paths/'));
      assert.equal(!/\bhidden\b/.test(attributes), visible, `${slug} in the list on ${today}`);
      assert.equal(pages.get('/sitemap.xml').includes(url), visible, `${slug} in the sitemap on ${today}`);
      assert.equal(pages.get('/feed.xml').includes(`${url}<`), false, `${slug} in the feed on ${today}`);
      assert.equal(/<body[^>]*data-page-publish/.test(pages.get(url)), !visible, `${slug} marked as scheduled on ${today}`);
    }
  }
});
