import assert from 'node:assert/strict';
import { test } from 'node:test';
import markdownIt from 'markdown-it';
import contentPlugin from '../../src/_plugins/content-plugin.js';
import { fakeEleventyConfig } from './eleventy-config.js';

const config = fakeEleventyConfig();
contentPlugin(config, markdownIt({ html: true, breaks: true, linkify: true }));

test('configures post excerpts with the more separator', () => {
  assert.deepEqual(config.frontMatter, { excerpt: true, excerpt_separator: '<!-- more -->' });
});

test('toHtml renders inline Markdown', () => {
  assert.equal(config.filters.toHtml('a **bold** word'), 'a <strong>bold</strong> word');
});

test('stripLinks removes anchor tags and keeps inner markup', () => {
  const html = config.filters.toHtml('See [the *guide*](https://devpro.fr) about ASP.NET');
  assert.match(html, /<a /);
  assert.equal(config.filters.stripLinks(html), 'See the <em>guide</em> about ASP.NET');
  assert.equal(config.filters.stripLinks('<abbr>AKS</abbr>'), '<abbr>AKS</abbr>');
});

test('filterByYear keeps only posts from the target year', () => {
  const old = { date: new Date('2017-05-01T12:00:00Z') };
  const recent = { date: new Date('2026-03-02T12:00:00Z') };
  assert.deepEqual(config.filters.filterByYear([old, recent], 2017), [old]);
});

test('filterByYear reads the year in UTC', () => {
  const zone = process.env.TZ;
  process.env.TZ = 'America/Chicago';
  try {
    const newYear = { date: new Date('2027-01-01T00:00:00Z') };
    assert.deepEqual(config.filters.filterByYear([newYear], 2027), [newYear]);
  } finally {
    if (zone === undefined) delete process.env.TZ;
    else process.env.TZ = zone;
  }
});

test('postYears returns each year with a post once, in order', () => {
  const posts = ['2027-01-01', '2016-07-17', '2016-07-18'].map(day => ({ date: new Date(`${day}T00:00:00Z`) }));
  const api = { getFilteredByTag: tag => (tag === 'posts' ? posts : []) };
  assert.deepEqual(config.collections.postYears(api), [2016, 2027]);
});

test('tagList returns unique sorted tags without the posts tag', () => {
  const items = [{ data: { tags: ['posts', 'linux', 'azure'] } }, { data: { tags: ['posts', 'azure'] } }, { data: {} }];
  assert.deepEqual(config.collections.tagList({ getAll: () => items }), ['azure', 'linux']);
});

test('guidesByCategory groups guides by category and puts missing ones under Uncategorized', () => {
  const containers = { data: { category: 'Containers' } };
  const images = { data: { category: 'Containers' } };
  const other = { data: {} };
  const api = { getFilteredByGlob: () => [containers, images, other] };
  assert.deepEqual(config.collections.guidesByCategory(api), { Containers: [containers, images], Uncategorized: [other] });
});
