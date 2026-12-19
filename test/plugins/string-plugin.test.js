import assert from 'node:assert/strict';
import { test } from 'node:test';
import stringPlugin from '../../src/_plugins/string-plugin.js';
import { fakeEleventyConfig } from './eleventy-config.js';

const config = fakeEleventyConfig();
stringPlugin(config);

test('capitalize uppercases only the first letter of each word', () => {
  assert.equal(config.filters.capitalize('azure devOps'), 'Azure DevOps');
});

test('replaceHyphens replaces hyphens with spaces', () => {
  assert.equal(config.filters.replaceHyphens('open-source-tool'), 'open source tool');
});

test('trim strips surrounding whitespace from strings and leaves other values unchanged', () => {
  assert.equal(config.filters.trim('  text\n'), 'text');
  assert.equal(config.filters.trim(undefined), undefined);
});

test('capitalize and replaceHyphens return empty or missing values unchanged', () => {
  assert.equal(config.filters.capitalize(undefined), undefined);
  assert.equal(config.filters.replaceHyphens(''), '');
});
