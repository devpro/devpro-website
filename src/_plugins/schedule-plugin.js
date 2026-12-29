// returns the publishing day of a post that is not published yet, and nothing for the others
export function scheduledDay(date) {
  // shows the scheduled posts on the local server, so that they can be read before their day
  if (process.env.ELEVENTY_RUN_MODE === 'serve') return undefined;
  return date > new Date() ? date.toISOString().slice(0, 10) : undefined;
}

export default function schedulePlugin(eleventyConfig) {
  eleventyConfig.addFilter('scheduledDay', scheduledDay);

  // hides the element in the HTML, and `schedule.js` shows it on its day, so that no build is necessary
  eleventyConfig.addFilter('publishAttributes', date => {
    const day = scheduledDay(date);
    return day ? ` data-publish="${day}" hidden` : '';
  });

  // adds the scheduled posts to the first published ones, because each of them takes a place in the list on its day
  eleventyConfig.addFilter('firstPublished', (posts, size) => {
    let published = 0;
    return posts.filter(post => {
      if (published === size) return false;
      if (!scheduledDay(post.date)) published++;
      return true;
    });
  });

  eleventyConfig.addFilter('publishedCount', posts => {
    const days = posts.map(post => scheduledDay(post.date)).filter(Boolean);
    const count = posts.length - days.length;
    return days.length > 0 ? `<span data-scheduled="${days.join(' ')}">${count}</span>` : String(count);
  });

  eleventyConfig.addFilter('hasOnePublished', posts => posts.filter(post => !scheduledDay(post.date)).length === 1);

  // serves the feed, because a feed reader does not run scripts
  eleventyConfig.addCollection('publishedPosts', collectionApi => {
    return collectionApi.getFilteredByTag('posts').filter(post => !scheduledDay(post.date));
  });
};
