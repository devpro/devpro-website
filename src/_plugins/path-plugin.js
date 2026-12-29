import { readdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { scheduledDay } from './schedule-plugin.js';

const postsFolder = join(import.meta.dirname, '../posts');

function knownPosts() {
  const files = readdirSync(postsFolder, { recursive: true }).filter(file => file.endsWith('.md'));
  return new Set(files.map(file => basename(file, '.md').replace(/^\d{4}-\d{2}-\d{2}-/, '')));
}

export default function pathPlugin(eleventyConfig) {
  eleventyConfig.addCollection('paths', collectionApi => {
    const posts = new Map(collectionApi.getFilteredByTag('posts').map(post => [post.fileSlug, post]));
    const [anyPost] = posts.values();
    const known = knownPosts();
    return (anyPost?.data.paths ?? [])
      .map(path => {
        const unknown = path.posts.filter(({ name }) => !known.has(name)).map(({ name }) => name);
        if (unknown.length > 0) throw new Error(`Path "${path.title}" has unknown posts: ${unknown.join(', ')}`);
        const steps = path.posts.filter(({ name }) => posts.has(name)).map(({ name, why }) => ({ post: posts.get(name), why, date: posts.get(name).date }));
        const dates = steps.map(step => step.date).sort((a, b) => a - b);
        // publishes a path with its second post, because there is nothing to follow before
        const published = dates[1];
        const updated = dates.filter(date => date <= published || !scheduledDay(date)).at(-1);
        return { ...path, steps, published, updated };
      })
      .filter(path => path.published);
  });

  eleventyConfig.addFilter('pathSteps', (paths, url) => {
    return paths.flatMap(path => {
      const index = path.steps.findIndex(step => step.post.url === url);
      if (index < 0) return [];
      // gives every neighbor from the nearest, because the nearest one can be a scheduled post
      return [{ path, position: path.steps.slice(0, index + 1), previous: path.steps.slice(0, index).reverse(), next: path.steps.slice(index + 1) }];
    });
  });
};
