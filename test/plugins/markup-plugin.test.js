import assert from 'node:assert/strict';
import { test } from 'node:test';
import markdownIt from 'markdown-it';
import markupPlugin from '../../src/_plugins/markup-plugin.js';
import { fakeEleventyConfig } from './eleventy-config.js';

const config = fakeEleventyConfig();
markupPlugin(config);
const parser = markdownIt();
config.libraries.md(parser);

test('fenced code is wrapped with the display name of its language', () => {
  const html = parser.render('```powershell\nGet-Item\n```');
  assert.match(html, /^<div class="code-block" data-language="PowerShell"><pre>.*Get-Item.*<\/pre>\s*<\/div>\s*$/s);
});

test('fenced code with highlighted lines keeps only the language', () => {
  assert.match(parser.render('```yaml/1,3\na: 1\n```'), /data-language="YAML"/);
});

test('fenced code with an unknown language displays and escapes the raw name', () => {
  assert.match(parser.render('```a"b\nx\n```'), /data-language="a&quot;b"/);
});

test('code without a language is labeled as text', () => {
  assert.match(parser.render('```\nx\n```'), /data-language="Text"/);
  assert.match(parser.render('    x'), /<div class="code-block" data-language="Text"><pre>/);
});

test('tables are wrapped in a scrollable container', () => {
  assert.match(parser.render('|a|\n|-|\n|b|'), /^<div class="table-scroll"><table>.*<\/table>\s*<\/div>\s*$/s);
});
