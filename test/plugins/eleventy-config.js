// records plugin registrations so unit tests can invoke filters and collections without a full build
export function fakeEleventyConfig() {
  const config = {
    filters: {},
    collections: {},
    libraries: {},
    plugins: [],
    preprocessors: {},
    frontMatter: undefined,
    addFilter: (name, filter) => { config.filters[name] = filter; },
    addCollection: (name, collection) => { config.collections[name] = collection; },
    amendLibrary: (name, amend) => { config.libraries[name] = amend; },
    addPlugin: (plugin, options) => { config.plugins.push({ plugin, options }); },
    addPreprocessor: (name, extensions, callback) => { config.preprocessors[name] = { extensions, callback }; },
    setFrontMatterParsingOptions: (options) => { config.frontMatter = options; }
  };
  return config;
}
