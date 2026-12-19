import assert from 'node:assert/strict';
import { test } from 'node:test';
import sitemapPlugin from '../../src/_plugins/sitemap-plugin.js';
import { fakeEleventyConfig } from './eleventy-config.js';

test('the sitemap leaves out the pages without an address and those that ask for it', async () => {
  const config = fakeEleventyConfig();
  await sitemapPlugin(config);
  const page = { url: '/about/', data: {} };
  const excluded = { url: '/tags/azure/', data: { excludeFromSitemap: true } };
  const unpublished = { url: false, data: {} };
  assert.deepEqual(config.collections.sitemap({ getAll: () => [page, excluded, unpublished] }), [page]);
});
