import assert from 'node:assert/strict';
import { test } from 'node:test';
import sitemapPlugin from '../../src/_plugins/sitemap-plugin.js';
import { fakeEleventyConfig } from './eleventy-config.js';

test('sitemap excludes pages without a URL or marked excludeFromSitemap, and scheduled pages', async () => {
  const config = fakeEleventyConfig();
  await sitemapPlugin(config);
  const page = { url: '/about/', data: {} };
  const excluded = { url: '/tags/azure/', data: { excludeFromSitemap: true } };
  const unpublished = { url: false, data: {} };
  const scheduled = { url: '/later/', date: new Date('2999-01-01'), data: {} };
  const scheduledPath = { url: '/paths/later/', date: new Date('2026-01-01'), data: { path: { published: new Date('2999-01-01') } } };
  assert.deepEqual(config.collections.sitemap({ getAll: () => [page, excluded, unpublished, scheduled, scheduledPath] }), [page]);
});
