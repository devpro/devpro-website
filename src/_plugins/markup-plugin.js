const languageNames = {
  bash: 'Bash',
  batch: 'Batch',
  csharp: 'C#',
  css: 'CSS',
  html: 'HTML',
  ini: 'INI',
  js: 'JavaScript',
  json: 'JSON',
  njk: 'Nunjucks',
  powershell: 'PowerShell',
  toml: 'TOML',
  ts: 'TypeScript',
  txt: 'Text',
  xml: 'XML',
  yaml: 'YAML'
};

export default function markupPlugin(eleventyConfig) {
  eleventyConfig.amendLibrary('md', (mdLib) => {
    const { rules } = mdLib.renderer;

    // carries the language as an attribute displayed by the stylesheet, so that the feed and the search index hold the code only
    const wrapCode = (rule) => (tokens, idx, options, env, self) => {
      // keeps the first part only, because "yaml/1,3" also lists the lines to highlight
      const language = tokens[idx].info.trim().split(/[\s/]/)[0] || 'txt';
      const name = mdLib.utils.escapeHtml(languageNames[language] ?? language);
      return `<div class="code-block" data-language="${name}">${rule(tokens, idx, options, env, self)}</div>\n`;
    };
    rules.fence = wrapCode(rules.fence);
    rules.code_block = wrapCode(rules.code_block);

    // scrolls a wide table inside its own container, so that the page itself never scrolls sideways
    rules.table_open = (tokens, idx, options, env, self) => `<div class="table-scroll">${self.renderToken(tokens, idx, options)}`;
    rules.table_close = (tokens, idx, options, env, self) => `${self.renderToken(tokens, idx, options)}</div>\n`;
  });
};
