# Contributing

## Solution design

### Dependencies

The website uses:

1. [Eleventy (11ty)](https://www.11ty.dev/) as static site generator (HTML builder)

    With the plugins:

    - [11ty/eleventy-plugin-syntaxhighlight](https://github.com/11ty/eleventy-plugin-syntaxhighlight)
    - [11ty/eleventy-plugin-rss](https://github.com/11ty/eleventy-plugin-rss)
    - [@11ty/eleventy-img](https://github.com/11ty/eleventy-img)

2. [Pico CSS](https://picocss.com/) as CSS framework (web design)

3. [Luxon](https://moment.github.io/luxon/) as wrapper for JavaScript dates and times

4. [Prism](https://prismjs.com/) as lightweight, extensible syntax highlighter, with the colors of both themes in `global.css`

5. [Pagefind](https://pagefind.app/) as static search engine

6. [markdown-it](https://github.com/markdown-it/markdown-it) as Markdown parser (already used by Eleventy but needed for additional filters)

    With the plugins:

    - [markdown-it/markdown-it-footnote](https://github.com/markdown-it/markdown-it-footnote)

7. [js-yaml](https://github.com/nodeca/js-yaml) as YAML data loader (js/json by default with Eleventy global data)

8. [Fontsource](https://fontsource.org/) as npm source of the self-hosted fonts, Montserrat (titles) and JetBrains Mono (code)

### File organization

```txt
<root>/
├── src/
│   ├── _data/
│   │   └── news/
│   │       └── 2025.yaml
│   │   ├── <type>.js
│   │   ├── <type>.json
│   │   └── <type>.yaml
│   ├── _includes/
│   │   └── <part>.njk
│   ├── _layouts/
│   │   └── <part>.njk
│   ├── _plugins/
│   │   └── <type>-plugin.js
│   ├── assets/
│   │   └── css/
│   │       └── global.css
│   │   └── scripts/
│   │       └── <component>.js
│   ├── pages/
│   │   ├── <page>.md
│   │   └── pages.json
│   ├── posts/
│   │   ├── YYYY/
│   │   │   └── YYYY-MM-DD-xxx.md
│   │   └── posts.json
│   ├── templates/
│   │   ├── <template>.njk
│   │   └── templates.json
│   └── index.md                  → home page
├── e2e/
│   ├── pages/                    → page objects
│   ├── tests/                    → Playwright specs
│   └── playwright.config.ts
├── scripts/
│   └── render-post-images.js     → SVG pictures to PNG
├── eleventy.config.js            → main file for Eleventy
└── Taskfile.yml                  → commands
```

## Local run

[Task](https://taskfile.dev) runs project commands.
Run `task` to list them.

Install the npm packages and the Playwright browser:

```bash
task install
```

Run the website with hot reload:

```bash
task start
```

## Scheduled posts

The date in the file name of a post is its publishing date, in UTC.
The build includes every post, and `schedule.js` shows each one in the browser on its day, without a new build.
The feed and the sitemap have no script, so the nightly run of `deploy.yml` adds a post to them on its day.
`task start` also shows the scheduled posts.

To change the day of a post, rename its file.

## Post pictures

Social networks show the picture of a post beside its link, and the post shows it under its title.
Its source is `src/posts/images/<name>.svg`, 1200 by 630 pixels, with the name of the post without the date.
The PNG is committed too, because social networks refuse SVG and the build machine does not have the fonts.
Render it after each change of the SVG:

```bash
task images -- <name>
```

Two lines in the front matter of the post add the picture and describe it:

```yaml
image: ../images/<name>.png
imageAlt: <description>
```

A new picture starts from the SVG of another post, and follows these rules:

- The hook is on two lines of about 30 characters, and gives the main fact of the post.
- The diagram explains one idea, and its form comes from the subject: a flow, a table, bars, a timeline or nested boxes.
- Each number, name and command comes from the post.
- The text is at least 22 pixels high, because a phone shows the picture at a third of its size.
- Red is the problem, amber is the cause or the point to watch, green is what works, and blue is neutral.
- A color never carries the meaning alone: a label or an icon says it too.
- The rendered PNG is looked at before the commit, because a text can leave its box.

## Learning paths

`src/_data/paths.yaml` lists the paths, with their posts in reading order.
A post is named by its file name without the date, and an unknown name stops the build.
A post is added to its path when it is written, even weeks before its publishing day.
It stays hidden in the path until that day, and a path appears when its first post is published.
The description and the introduction present the general topic and never the posts, so that they stay correct when the list changes.

## Unit tests

The [Node.js test runner](https://nodejs.org/api/test.html) tests the filters and collections in `src/_plugins`.

```bash
task test:unit
```

## End-to-end tests

[Playwright](https://playwright.dev) tests the built site served from `_site`, matching GitHub Pages.
Page objects in `e2e/pages` hold the locators, and specs in `e2e/tests` use only those page objects.
The CI `build-test` job runs these tests, and `.istarci.yml` sets the Playwright image for local CI runs.

```bash
task test:e2e
task test:e2e -- tests/search.spec.ts
```

Capture screenshots of every page at four widths in both themes into `e2e/screenshots`:

```bash
task test:screenshots
```

## Old blog

Some posts up to 2023 come from `blog-bertrand-thomas.devpro.fr`, a WordPress site on OVH.
`legacy/blog-bertrand-thomas/.htaccess` redirects each old address to its new page.
Deploy it to the root folder of that site on OVH instead of the WordPress file, and keep the domain attached to the hosting.

Post URLs come from post titles, so update this file whenever a migrated post title changes.

## Tips

- Get collection length

```njk
{% set postsCount = collections.posts | length %}
```

- Add a comma while displaying a list

```njk
{% for tag in tags %}
  <a href="/tags/{{ tag | slug }}">{{ tag }}</a>{% if not loop.last %}, {% endif %}
{% endfor %}
```

- Eleventy ignores files in folders starting with an underscore when building the site
