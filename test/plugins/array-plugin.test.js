import assert from 'node:assert/strict';
import { test } from 'node:test';
import arrayPlugin from '../../src/_plugins/array-plugin.js';
import { fakeEleventyConfig } from './eleventy-config.js';

const config = fakeEleventyConfig();
arrayPlugin(config);

test('first returns the start of the list and leaves the list as it is', () => {
  const list = [1, 2, 3];
  assert.deepEqual(config.filters.first(list, 2), [1, 2]);
  assert.deepEqual(config.filters.first(list, 5), [1, 2, 3]);
  assert.deepEqual(list, [1, 2, 3]);
});

test('withAnyTag keeps the items that share a tag, and accepts an item without tags', () => {
  const azure = { data: { tags: ['posts', 'azure'] } };
  const linux = { data: { tags: ['posts', 'linux'] } };
  const untagged = { data: {} };
  assert.deepEqual(config.filters.withAnyTag([azure, linux, untagged], ['azure', 'dotnet']), [azure]);
});
