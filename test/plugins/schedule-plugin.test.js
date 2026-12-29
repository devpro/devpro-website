import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';
import schedulePlugin from '../../src/_plugins/schedule-plugin.js';
import { fakeEleventyConfig } from './eleventy-config.js';

const runMode = process.env.ELEVENTY_RUN_MODE;

beforeEach(() => {
  process.env.ELEVENTY_RUN_MODE = 'build';
  mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-28T06:07:00Z') });
});

afterEach(() => {
  mock.timers.reset();
  if (runMode === undefined) delete process.env.ELEVENTY_RUN_MODE;
  else process.env.ELEVENTY_RUN_MODE = runMode;
});

const config = fakeEleventyConfig();
schedulePlugin(config);

const old = { date: new Date('2017-05-01T00:00:00Z') };
const today = { date: new Date('2026-12-28T00:00:00Z') };
const tomorrow = { date: new Date('2026-12-29T00:00:00Z') };

test('only the posts of the next days are hidden', () => {
  assert.equal(config.filters.publishAttributes(tomorrow.date), ' data-publish="2026-12-29" hidden');
  assert.equal(config.filters.publishAttributes(today.date), '');
  assert.equal(config.filters.publishAttributes(old.date), '');
});

test('the scheduled posts come in addition to the size of a list', () => {
  assert.deepEqual(config.filters.firstPublished([tomorrow, today, old], 1), [tomorrow, today]);
});

test('a count keeps the days of the scheduled posts', () => {
  assert.equal(config.filters.publishedCount([tomorrow, today, old]), '<span data-scheduled="2026-12-29">2</span>');
  assert.equal(config.filters.publishedCount([today, old]), '2');
});

test('the published posts leave out the scheduled ones', () => {
  assert.deepEqual(config.collections.publishedPosts({ getFilteredByTag: () => [old, today, tomorrow] }), [old, today]);
});

test('the local server shows the scheduled posts', () => {
  process.env.ELEVENTY_RUN_MODE = 'serve';
  assert.equal(config.filters.publishAttributes(tomorrow.date), '');
});
