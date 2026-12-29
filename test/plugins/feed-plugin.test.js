import assert from 'node:assert/strict';
import { test } from 'node:test';
import websiteData from '../../src/_data/website.js';
import feedPlugin from '../../src/_plugins/feed-plugin.js';
import { fakeEleventyConfig } from './eleventy-config.js';

test('registers the Atom feed for posts with site metadata', () => {
  const config = fakeEleventyConfig();
  feedPlugin(config);
  const [{ options }] = config.plugins;
  assert.equal(options.outputPath, '/feed.xml');
  assert.equal(options.collection.name, 'publishedPosts');
  assert.equal(options.metadata.base, websiteData.baseUrl);
});
