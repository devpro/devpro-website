import assert from 'node:assert/strict';
import { test } from 'node:test';
import websiteData from '../../src/_data/website.js';
import feedPlugin from '../../src/_plugins/feed-plugin.js';
import { fakeEleventyConfig } from './eleventy-config.js';

test('the feed holds the posts and the address of the website', () => {
  const config = fakeEleventyConfig();
  feedPlugin(config);
  const [{ options }] = config.plugins;
  assert.equal(options.outputPath, '/feed.xml');
  assert.equal(options.collection.name, 'posts');
  assert.equal(options.metadata.base, websiteData.baseUrl);
});
