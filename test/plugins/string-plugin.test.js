import assert from 'node:assert/strict';
import { test } from 'node:test';
import stringPlugin from '../../src/_plugins/string-plugin.js';
import { fakeEleventyConfig } from './eleventy-config.js';

const config = fakeEleventyConfig();
stringPlugin(config);

test('capitalize changes the first letter of each word only', () => {
  assert.equal(config.filters.capitalize('azure devOps'), 'Azure DevOps');
});

test('replaceHyphens writes spaces', () => {
  assert.equal(config.filters.replaceHyphens('open-source-tool'), 'open source tool');
});

test('trim removes the spaces around a text and returns another value as it is', () => {
  assert.equal(config.filters.trim('  text\n'), 'text');
  assert.equal(config.filters.trim(undefined), undefined);
});

test('a missing text stays missing', () => {
  assert.equal(config.filters.capitalize(undefined), undefined);
  assert.equal(config.filters.replaceHyphens(''), '');
});
