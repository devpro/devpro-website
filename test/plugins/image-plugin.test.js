import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import imagePlugin from '../../src/_plugins/image-plugin.js';
import { fakeEleventyConfig } from './eleventy-config.js';

const config = fakeEleventyConfig();
await imagePlugin(config);

test('getTransformedUrl returns null when the image source is empty', async () => {
  assert.equal(await config.filters.getTransformedUrl(undefined, {}), null);
});

test('getTransformedUrl writes the resized image beside the page output', async (t) => {
  const output = mkdtempSync(join(tmpdir(), 'devpro-website-'));
  t.after(() => rmSync(output, { recursive: true }));
  const page = { inputPath: 'src/pages/about.md', outputPath: join(output, 'index.html'), url: '/about/' };
  const url = await config.filters.getTransformedUrl('images/bertrand-lecres.jpg', page);
  assert.match(url, /^\/about\/[\w-]+\.(jpg|jpeg)$/);
  assert.ok(existsSync(join(output, url.replace('/about/', ''))));
});
