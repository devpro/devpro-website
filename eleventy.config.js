import { load as yamlLoad, YAML11_SCHEMA } from 'js-yaml';
import markdownIt from 'markdown-it';
import syntaxHighlightPlugin from '@11ty/eleventy-plugin-syntaxhighlight';
import footnote_plugin from 'markdown-it-footnote';
import * as pagefind from 'pagefind';
import arrayPlugin from './src/_plugins/array-plugin.js';
import contentPlugin from './src/_plugins/content-plugin.js';
import datePlugin from './src/_plugins/date-plugin.js';
import feedPlugin from './src/_plugins/feed-plugin.js';
import imagePlugin from './src/_plugins/image-plugin.js';
import markupPlugin from './src/_plugins/markup-plugin.js';
import pathPlugin from './src/_plugins/path-plugin.js';
import schedulePlugin from './src/_plugins/schedule-plugin.js';
import sitemapPlugin from './src/_plugins/sitemap-plugin.js';
import stringPlugin from './src/_plugins/string-plugin.js';

export default function configureEleventy(eleventyConfig) {
  const markdownOptions = {
    html: true,
    breaks: true,
    linkify: true
  };
  let markdownParser = markdownIt(markdownOptions);
  // eleventyConfig.setLibrary('md', markdownParser);

  eleventyConfig.ignores.add('src/_drafts/**');

  // uses YAML 1.1 so unquoted dates in data files parse as Date objects for Luxon
  eleventyConfig.addDataExtension('yaml, yml', contents => yamlLoad(contents, { schema: YAML11_SCHEMA }));

  eleventyConfig
    .addPassthroughCopy({
      'node_modules/@picocss/pico/css/pico.min.css': 'css/pico.min.css',
      'node_modules/@fontsource-variable/montserrat/files/montserrat-latin-wght-normal.woff2': 'fonts/montserrat.woff2',
      'node_modules/@fontsource-variable/montserrat/LICENSE': 'fonts/montserrat-license.txt',
      'node_modules/@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2': 'fonts/jetbrains-mono.woff2',
      'node_modules/@fontsource-variable/jetbrains-mono/LICENSE': 'fonts/jetbrains-mono-license.txt',
      'src/assets/css': 'css',
      'src/assets/images': 'images',
      'src/assets/scripts': 'scripts'
    });

  eleventyConfig.amendLibrary("md", (mdLib) => mdLib.use(footnote_plugin));
  eleventyConfig.addPlugin(syntaxHighlightPlugin);
  eleventyConfig.addPlugin(arrayPlugin);
  eleventyConfig.addPlugin(contentPlugin, markdownParser);
  eleventyConfig.addPlugin(datePlugin);
  eleventyConfig.addPlugin(feedPlugin);
  eleventyConfig.addPlugin(imagePlugin);
  eleventyConfig.addPlugin(markupPlugin);
  eleventyConfig.addPlugin(pathPlugin);
  eleventyConfig.addPlugin(schedulePlugin);
  eleventyConfig.addPlugin(sitemapPlugin);
  eleventyConfig.addPlugin(stringPlugin);

  // disables DOM diffing on hot reload, so the copy button script attaches to fresh code blocks
  eleventyConfig.setServerOptions({
    domDiff: false
  });

  eleventyConfig.on('eleventy.after', async () => {
    const { index, errors } = await pagefind.createIndex();
    // stops the build on an error, because Pagefind returns its errors instead of throwing them
    const check = (messages) => {
      if (messages.length > 0) throw new Error(`Pagefind: ${messages.join(', ')}`);
    };
    try {
      check(errors);
      check((await index.addDirectory({ path: '_site' })).errors);
      check((await index.writeFiles({ outputPath: '_site/pagefind' })).errors);
    } finally {
      await pagefind.close();
    }
  });

  return {
    dir: {
      input: 'src',
      includes: '_includes',
      layouts: '_layouts',
      output: '_site'
    }
  };
};
