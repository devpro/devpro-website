import assert from 'node:assert/strict';
import { test } from 'node:test';
import arrayPlugin from '../../src/_plugins/array-plugin.js';
import { fakeEleventyConfig } from './eleventy-config.js';

const config = fakeEleventyConfig();
arrayPlugin(config);

test('first returns the leading items without mutating the input array', () => {
  const list = [1, 2, 3];
  assert.deepEqual(config.filters.first(list, 2), [1, 2]);
  assert.deepEqual(config.filters.first(list, 5), [1, 2, 3]);
  assert.deepEqual(list, [1, 2, 3]);
});
