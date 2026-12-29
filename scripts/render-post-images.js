import { readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { chromium } from '@playwright/test';

const folder = 'src/posts/images';
const names = process.argv.slice(2);
const sources = readdirSync(folder)
  .filter(file => file.endsWith('.svg'))
  .filter(file => names.length === 0 || names.includes(basename(file, '.svg')));

// embeds the fonts of the website, so that the picture does not depend on the fonts of the machine
const fontFace = (family, file) => {
  const data = readFileSync(join('node_modules/@fontsource-variable', file)).toString('base64');
  return `@font-face { font-family: "${family}"; src: url(data:font/woff2;base64,${data}) format("woff2"); font-weight: 100 900; }`;
};
const style = [
  fontFace('Montserrat', 'montserrat/files/montserrat-latin-wght-normal.woff2'),
  fontFace('JetBrains Mono', 'jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2'),
  'body { margin: 0; } svg { display: block; }'
].join('\n');

const browser = await chromium.launch();
try {
  // doubles the pixels, so that the text stays sharp on a high density screen
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2 });
  for (const source of sources) {
    const target = join(folder, `${basename(source, '.svg')}.png`);
    await page.setContent(`<style>${style}</style>${readFileSync(join(folder, source), 'utf8')}`);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: target });
    console.log(target);
  }
} finally {
  await browser.close();
}
