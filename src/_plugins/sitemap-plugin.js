import { scheduledDay } from './schedule-plugin.js';

export default async function sitemapPlugin(eleventyConfig) {
  eleventyConfig.addCollection('sitemap', collection => {
    const pages = collection.getAll().filter((item) => {
      return item.url &&
        !item.data.excludeFromSitemap &&
        !scheduledDay(item.data.path?.published ?? item.date);
    });
    return pages;
  });
}
