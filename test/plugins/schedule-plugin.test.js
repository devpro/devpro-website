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

function schedule(inputPath, date) {
  const config = fakeEleventyConfig();
  schedulePlugin(config);
  return config.preprocessors.schedule.callback({ page: { inputPath, date: new Date(date) } });
}

test('a build skips the posts of the next days', () => {
  assert.equal(schedule('./src/posts/2026/2026-12-29-later.md', '2026-12-29T00:00:00Z'), false);
});

test('a build keeps the posts of the day and of the past', () => {
  assert.notEqual(schedule('./src/posts/2026/2026-12-28-today.md', '2026-12-28T00:00:00Z'), false);
  assert.notEqual(schedule('./src/posts/2017/2017-05-01-old.md', '2017-05-01T00:00:00Z'), false);
});

test('a build keeps the pages that are not posts', () => {
  assert.notEqual(schedule('./src/pages/about.md', '2026-12-29T00:00:00Z'), false);
});

test('the local server shows the scheduled posts', () => {
  process.env.ELEVENTY_RUN_MODE = 'serve';
  assert.notEqual(schedule('./src/posts/2026/2026-12-29-later.md', '2026-12-29T00:00:00Z'), false);
});
