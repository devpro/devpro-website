export default function schedulePlugin(eleventyConfig) {
  // skips the page before the collections exist, so that the lists, the tags, the feed, the sitemap and the search never show a post early
  eleventyConfig.addPreprocessor('schedule', 'md', ({ page }) => {
    // keeps the scheduled posts on the local server, so that they can be read before their day
    if (process.env.ELEVENTY_RUN_MODE === 'serve') return;
    if (page.inputPath.includes('/posts/') && page.date > new Date()) return false;
  });
};
