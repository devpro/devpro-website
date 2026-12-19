import assert from 'node:assert/strict';
import { test } from 'node:test';
import markdownIt from 'markdown-it';
import contentPlugin from '../../src/_plugins/content-plugin.js';
import { fakeEleventyConfig } from './eleventy-config.js';

const config = fakeEleventyConfig();
contentPlugin(config, markdownIt({ html: true, breaks: true, linkify: true }));

test('the excerpt of a post ends at the separator', () => {
  assert.deepEqual(config.frontMatter, { excerpt: true, excerpt_separator: '<!-- more -->' });
});

test('toHtml renders inline Markdown', () => {
  assert.equal(config.filters.toHtml('a **bold** word'), 'a <strong>bold</strong> word');
});

test('stripLinks keeps the text and the other tags', () => {
  const html = config.filters.toHtml('See [the *guide*](https://devpro.fr) about ASP.NET');
  assert.match(html, /<a /);
  assert.equal(config.filters.stripLinks(html), 'See the <em>guide</em> about ASP.NET');
  assert.equal(config.filters.stripLinks('<abbr>AKS</abbr>'), '<abbr>AKS</abbr>');
});

test('filterByYear keeps the posts of the year', () => {
  const old = { date: new Date('2017-05-01T12:00:00Z') };
  const recent = { date: new Date('2026-03-02T12:00:00Z') };
  assert.deepEqual(config.filters.filterByYear([old, recent], 2017), [old]);
});

test('tagList holds each tag once, sorted, without the tag of the collection', () => {
  const items = [{ data: { tags: ['posts', 'linux', 'azure'] } }, { data: { tags: ['posts', 'azure'] } }, { data: {} }];
  assert.deepEqual(config.collections.tagList({ getAll: () => items }), ['azure', 'linux']);
});

test('guidesByCategory groups the guides, with a group for those without a category', () => {
  const containers = { data: { category: 'Containers' } };
  const images = { data: { category: 'Containers' } };
  const other = { data: {} };
  const api = { getFilteredByGlob: () => [containers, images, other] };
  assert.deepEqual(config.collections.guidesByCategory(api), { Containers: [containers, images], Uncategorized: [other] });
});
