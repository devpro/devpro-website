// records plugin registrations so unit tests can invoke filters and collections without a full build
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
