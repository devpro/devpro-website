import assert from 'node:assert/strict';
import { test } from 'node:test';
import pathPlugin from '../../src/_plugins/path-plugin.js';
import { fakeEleventyConfig } from './eleventy-config.js';

const config = fakeEleventyConfig();
pathPlugin(config);

function post(fileSlug, day) {
  return { url: `/${fileSlug}/`, fileSlug, date: new Date(`${day}T00:00:00Z`), data: {} };
}

// uses the names of real posts, because the plugin compares the names with the files
const minio = post('minio-distribution', '2025-10-26');
const lockin = post('secured-images-lockin', '2025-11-07');
const nuget = post('nuget-unlist', '2026-03-02');

function pathsOf(names, published) {
  const paths = [{ title: 'Images', slug: 'images', description: 'About images', posts: names.map(name => ({ name, why: `Why ${name}` })) }];
  const items = published.map(item => ({ ...item, data: { paths } }));
  return config.collections.paths({ getFilteredByTag: tag => (tag === 'posts' ? items : []) });
}

test('a path keeps its own order and takes the date of its newest post', () => {
  const [path] = pathsOf(['secured-images-lockin', 'minio-distribution'], [minio, lockin]);
  assert.deepEqual(path.steps.map(step => [step.post.url, step.why]), [
    ['/secured-images-lockin/', 'Why secured-images-lockin'],
    ['/minio-distribution/', 'Why minio-distribution']
  ]);
  assert.deepEqual(path.updated, lockin.date);
});

test('a path is published with its first post, and a scheduled post does not change its date', () => {
  const later = post('nuget-unlist', '2999-01-01');
  const [path] = pathsOf(['nuget-unlist', 'secured-images-lockin', 'minio-distribution'], [minio, lockin, later]);
  assert.equal(path.steps.length, 3);
  assert.deepEqual(path.published, minio.date);
  assert.deepEqual(path.followed, lockin.date);
  assert.deepEqual(path.updated, lockin.date);
});

test('a path accepts posts that are all in the future', () => {
  const first = post('minio-distribution', '2999-01-01');
  const second = post('secured-images-lockin', '2999-01-02');
  const [path] = pathsOf(['secured-images-lockin', 'minio-distribution'], [first, second]);
  assert.equal(path.steps.length, 2);
  assert.deepEqual(path.published, first.date);
  assert.deepEqual(path.updated, first.date);
});

test('a path with one post exists, and has nothing to follow', () => {
  const [path] = pathsOf(['minio-distribution'], [minio]);
  assert.deepEqual(path.published, minio.date);
  assert.equal(path.followed, undefined);
});

test('a path without a post does not exist', () => {
  assert.deepEqual(pathsOf([], [minio]), []);
});

test('a path with an unknown post stops the build', () => {
  assert.throws(() => pathsOf(['no-such-post', 'minio-distribution'], [minio]), /Images.*no-such-post/);
});

test('pathSteps gives the position of a post and its neighbors', () => {
  const paths = pathsOf(['secured-images-lockin', 'minio-distribution', 'nuget-unlist'], [minio, lockin, nuget]);
  const [middle] = config.filters.pathSteps(paths, minio.url);
  assert.equal(middle.path, paths[0]);
  assert.equal(middle.position.length, 2);
  assert.deepEqual(middle.previous.map(step => step.post.url), [lockin.url]);
  assert.deepEqual(middle.next.map(step => step.post.url), [nuget.url]);
  const [first] = config.filters.pathSteps(paths, lockin.url);
  assert.deepEqual(first.previous, []);
  assert.deepEqual(first.next.map(step => step.post.url), [minio.url, nuget.url]);
  assert.deepEqual(config.filters.pathSteps(paths, '/about/'), []);
});
