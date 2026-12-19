import assert from 'node:assert/strict';
import { test } from 'node:test';
import datePlugin from '../../src/_plugins/date-plugin.js';
import { fakeEleventyConfig } from './eleventy-config.js';

const config = fakeEleventyConfig();
datePlugin(config);

// uses midnight UTC as Eleventy does for the date of a file name, because another time zone could show the day before
const date = new Date('2017-11-25T00:00:00Z');

test('the dates are written in UTC', () => {
  assert.equal(config.filters.readableDate(date), 'November 25, 2017');
  assert.equal(config.filters.htmlDateString(date), '2017-11-25');
  assert.equal(config.filters.getYear(date), '2017');
  assert.equal(config.filters.toIsoString(date), '2017-11-25T00:00:00.000Z');
});

test('readableDate accepts a format and a time zone', () => {
  assert.equal(config.filters.readableDate(date, 'yyyy-LL-dd HH:mm', 'America/Chicago'), '2017-11-24 18:00');
});

test('sortByDate puts the oldest first and leaves the list as it is', () => {
  const recent = { date: new Date('2023-01-01T00:00:00Z') };
  const list = [recent, { date }];
  assert.deepEqual(config.filters.sortByDate(list), [{ date }, recent]);
  assert.equal(list[0], recent);
});
