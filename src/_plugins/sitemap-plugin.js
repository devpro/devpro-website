export default async function sitemapPlugin(eleventyConfig) {
  eleventyConfig.addCollection('sitemap', collection => {
    const pages = collection.getAll().filter((item) => {
      return item.url &&
        !item.data.excludeFromSitemap;
    });
    return pages;
  });
}
