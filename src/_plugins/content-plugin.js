export default function contentPlugin(eleventyConfig, markdownParser) {
  eleventyConfig.setFrontMatterParsingOptions({
    excerpt: true,
    excerpt_separator: '<!-- more -->'
  });

  eleventyConfig.addFilter('toHtml', (content) => {
    return markdownParser.renderInline(content);
  });

  // keeps the text of the links only, because a card is a link and HTML forbids a link in a link
  eleventyConfig.addFilter('stripLinks', (html) => {
    return html.replace(/<\/?a\b[^>]*>/g, '');
  });

  eleventyConfig.addFilter("filterByYear", (posts, year) => {
    return posts.filter(post => {
      const postYear = new Date(post.date).getUTCFullYear();
      return postYear === year;
    });
  });

  // reads the years from the posts, so that a new year appears with its first post
  eleventyConfig.addCollection("postYears", function (collectionApi) {
    const years = collectionApi.getFilteredByTag("posts").map(post => new Date(post.date).getUTCFullYear());
    return [...new Set(years)].sort((a, b) => a - b);
  });

  eleventyConfig.addCollection("tagList", function (collectionApi) {
    const tagsSet = new Set();
    collectionApi.getAll().forEach(item => {
      const tags = item.data.tags || [];
      tags.filter(tag => !['posts'].includes(tag)).forEach(tag => tagsSet.add(tag));
    });
    // fixes the language, so that the order does not follow the settings of the machine
    return [...tagsSet].sort((a, b) => a.localeCompare(b, 'en'));
  });

  eleventyConfig.addCollection("guidesByCategory", function (collectionApi) {
    const guides = collectionApi.getFilteredByGlob("src/guides/*.md");
    const map = {};
    guides.forEach(guide => {
      const category = guide.data.category || "Uncategorized";
      if (!map[category]) map[category] = [];
      map[category].push(guide);
    });
    return map;
  });
};
