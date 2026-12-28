import { readdirSync } from 'node:fs';
import { basename, join } from 'node:path';

const postsFolder = join(import.meta.dirname, '../posts');

// reads the names from the files, because the published posts alone cannot tell a scheduled post from a wrong name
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
        const steps = path.posts.filter(({ name }) => posts.has(name)).map(({ name, why }) => ({ post: posts.get(name), why }));
        return { ...path, steps, updated: new Date(Math.max(...steps.map(step => step.post.date))) };
      })
      // hides a path with one post, because there is nothing to follow yet
      .filter(path => path.steps.length > 1);
  });

  eleventyConfig.addFilter('pathSteps', (paths, url) => {
    return paths.flatMap(path => {
      const index = path.steps.findIndex(step => step.post.url === url);
      if (index < 0) return [];
      return [{ path, position: index + 1, previous: path.steps[index - 1]?.post, next: path.steps[index + 1]?.post }];
    });
  });
};
