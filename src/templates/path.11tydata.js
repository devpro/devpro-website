// computes in JavaScript, because a template would turn the date into text, and the sitemap needs a date
export default {
  eleventyComputed: {
    title: data => data.path?.title,
    description: data => data.path?.description,
    lastUpdated: data => data.path?.updated
  }
};
