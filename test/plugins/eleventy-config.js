/** Records what a plugin registers, so that a test calls a filter or a collection without a site build. */
export function fakeEleventyConfig() {
  const config = {
    filters: {},
    collections: {},
    plugins: [],
    frontMatter: undefined,
    addFilter: (name, filter) => { config.filters[name] = filter; },
    addCollection: (name, collection) => { config.collections[name] = collection; },
    addPlugin: (plugin, options) => { config.plugins.push({ plugin, options }); },
    setFrontMatterParsingOptions: (options) => { config.frontMatter = options; }
  };
  return config;
}
