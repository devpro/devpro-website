import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import imagePlugin from '../../src/_plugins/image-plugin.js';
import { fakeEleventyConfig } from './eleventy-config.js';

const config = fakeEleventyConfig();
await imagePlugin(config);

test('a page without an image has no address for it', async () => {
  assert.equal(await config.filters.getTransformedUrl(undefined, {}), null);
});

test('the image of a page is written next to the page, under the address of the page', async (t) => {
  const output = mkdtempSync(join(tmpdir(), 'devpro-website-'));
  t.after(() => rmSync(output, { recursive: true }));
  const page = { inputPath: 'src/pages/about.md', outputPath: join(output, 'index.html'), url: '/about/' };
  const url = await config.filters.getTransformedUrl('images/bertrand-lecres.jpg', page);
  assert.match(url, /^\/about\/[\w-]+\.(jpg|jpeg)$/);
  assert.ok(existsSync(join(output, url.replace('/about/', ''))));
});
