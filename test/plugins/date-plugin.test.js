import assert from 'node:assert/strict';
import { test } from 'node:test';
import datePlugin from '../../src/_plugins/date-plugin.js';
import { fakeEleventyConfig } from './eleventy-config.js';

const config = fakeEleventyConfig();
datePlugin(config);

// uses midnight UTC to match Eleventy filename dates, because a local timezone can shift the day back
const date = new Date('2017-11-25T00:00:00Z');

test('formats dates in UTC by default', () => {
  assert.equal(config.filters.readableDate(date), 'November 25, 2017');
  assert.equal(config.filters.htmlDateString(date), '2017-11-25');
  assert.equal(config.filters.getYear(date), '2017');
  assert.equal(config.filters.toIsoString(date), '2017-11-25T00:00:00.000Z');
});

test('readableDate applies custom format and time zone', () => {
  assert.equal(config.filters.readableDate(date, 'yyyy-LL-dd HH:mm', 'America/Chicago'), '2017-11-24 18:00');
});

test('sortByDate orders items oldest first without mutating the input array', () => {
  const recent = { date: new Date('2023-01-01T00:00:00Z') };
  const list = [recent, { date }];
  assert.deepEqual(config.filters.sortByDate(list), [{ date }, recent]);
  assert.equal(list[0], recent);
});
