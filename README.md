# OpenUtils

Free developer tools that run in your browser. No account, no uploads.

**[openutils.vercel.app](https://openutils.vercel.app)**

![OpenUtils](public/og/home.jpg)

| Tool | What it does |
|---|---|
| [JSON Studio](https://openutils.vercel.app/json-studio) | See the shape of your data as a map, format, validate, minify, compare, explore as a tree, query with JSONPath, convert to CSV |
| [Timestamp Converter](https://openutils.vercel.app/unix-timestamp-converter) | Turn any timestamp into a readable date and back: Unix seconds to nanoseconds, ISO 8601, SQL, Excel, FILETIME, .NET ticks, UUIDs and more |
| [Markdown Studio](https://openutils.vercel.app/markdown-studio) | Write Markdown as a finished page, with diagrams, a table maker, four styles, and PDF and HTML export |
| [Architecture Diagram Builder](https://openutils.vercel.app/architecture-diagram-builder) | Draw a system, switch it between AWS, Google Cloud and Azure, see what breaks when a part fails, export PNG, SVG, JSON or Mermaid |
| [Design Toolkit](https://openutils.vercel.app/design-toolkit) | Turn one color into a palette, gradient, readable text, shadow and corners, as CSS or Tailwind, and shrink SVG files |
| [GitHub Profile Analyzer](https://openutils.vercel.app/github-profile-analyzer) | See any GitHub account as tree rings, with languages, activity and a score that shows its working. Put your own on your profile, in one of six designs |
| [Focus Dashboard](https://openutils.vercel.app/focus-dashboard) | A timer where night falls as you focus, with tasks, habits, a daily goal and statistics kept in your browser |
| [Mock API Generator](https://openutils.vercel.app/mock-api-generator) | Turn one JSON record into a working REST API, try it in the page and download it as a server |
| [JWT Inspector](https://openutils.vercel.app/jwt-inspector) | Read a token like a travel pass, with a live countdown, and find out why it was rejected |
| [Regex Playground](https://openutils.vercel.app/regex-playground) | Live matches, plain-language explanations, replacements and test cases |
| [Cron Builder](https://openutils.vercel.app/cron-builder) | Build a schedule visually and see every run of the week ahead, in any timezone |
| [SQL Studio](https://openutils.vercel.app/sql-studio) | Format, explain and convert queries, and run them on SQLite in the browser |

Some jobs have a page of their own: [Current Unix Timestamp](https://openutils.vercel.app/current-unix-timestamp), [Date to Unix Timestamp](https://openutils.vercel.app/date-to-unix-timestamp), [ISO 8601 Converter](https://openutils.vercel.app/iso-8601-converter), [SQL Timestamp Converter](https://openutils.vercel.app/sql-timestamp-converter), [Discord Timestamp Generator](https://openutils.vercel.app/discord-timestamp-generator), [Excel Date Converter](https://openutils.vercel.app/excel-date-converter), [Windows FILETIME Converter](https://openutils.vercel.app/windows-filetime-converter), [.NET Ticks Converter](https://openutils.vercel.app/dotnet-ticks-converter), [UUID Timestamp Extractor](https://openutils.vercel.app/uuid-timestamp-extractor), [JSON Diff](https://openutils.vercel.app/json-diff), [JSON to CSV](https://openutils.vercel.app/json-to-csv), [JSONPath Tester](https://openutils.vercel.app/jsonpath-tester), [GitHub Profile Widget](https://openutils.vercel.app/github-profile-widget), [SQL Formatter](https://openutils.vercel.app/sql-formatter), [SQL Converter](https://openutils.vercel.app/sql-converter), [Color Palette Generator](https://openutils.vercel.app/color-palette-generator), [CSS Gradient Generator](https://openutils.vercel.app/css-gradient-generator), [Contrast Checker](https://openutils.vercel.app/contrast-checker), [Box Shadow Generator](https://openutils.vercel.app/box-shadow-generator), [Border Radius Generator](https://openutils.vercel.app/border-radius-generator) and [SVG Optimizer](https://openutils.vercel.app/svg-optimizer).

## Why another set of tools

- **Your input stays with you.** Every page ships a [content security policy](scripts/prerender.mjs) that stops scripts from connecting to other sites, with one exception: GitHub Profile Analyzer, which may only contact GitHub's public API. Markdown Studio may also load pictures your document links to. One picture is drawn on a server: the [profile widget](api/card.ts), because GitHub has to load it from somewhere. It reads public numbers only.
- **Your data is not changed.** JSON Studio has its own parser, so `12345678901234567890` stays exactly that. Formatters built on `JSON.parse` round it.
- **Runaway code gets stopped.** Patterns and queries run in a worker and are stopped if they take too long.
- **No guessing.** The SQL converter lists what it could not convert instead of producing something that looks right. The SVG optimizer compares the picture before and after, and tells you if it changed.

## Support

Every tool is free and complete. If one saved you time, you can [buy me a coffee](https://buymeacoffee.com/iabnormal) or [sponsor me on GitHub](https://github.com/sponsors/iABn0rma1).

## Run it locally

Needs Node.js 22 or later.

```sh
npm install
npm run dev
```

| Command | What it does |
|---|---|
| `npm test` | Unit tests |
| `npm run typecheck` | TypeScript checks |
| `npm run build` | Builds the site and writes a static HTML file for each page |
| `npm run preview` | Serves the build at http://localhost:4173 |
| `node tests/smoke.mjs` | Drives every page of the running preview in Chrome |
| `node scripts/indexnow.mjs` | Tells Bing and other search engines about the pages, after a deploy |
| `node scripts/og.mjs` | Takes the preview picture of every page again. Run it after a first view changes |

## How it is put together

React, TypeScript, Tailwind CSS and Vite. There is no backend, apart from one function that draws the profile widget.

```
src/site.ts          Names, links and page descriptions
src/tools/<tool>/    One folder per tool: logic, tests and Page.tsx
api/card.ts          Draws the profile widget for GitHub, at /card/NAME.svg
src/components/      Shared layout, editor and controls
scripts/prerender.mjs  Static HTML, metadata, sitemap and security policy
```

The logic in each tool folder does not depend on React, so it can be tested and reused on its own.

The widget works without any setup, but GitHub only answers 60 requests an hour from one address without a token. Set `GITHUB_TOKEN` on the server to raise that to 5,000. Use a token with no permissions: it only reads public data. When GitHub does not answer, the picture shows the numbers saved in its address, with their date.

## Roadmap

Planned, roughly in this order. [Open an issue](https://github.com/iABn0rma1/openutils/issues/new/choose) to suggest something or argue for a different order.

- Cloud Cost Estimator

## Contact

Made by [iABnormal](https://iabnormal.com). Write to [whois@iabnormal.com](mailto:whois@iabnormal.com).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Released under the [MIT License](LICENSE), except the [AWS Architecture Icons](src/tools/arch/aws/README.md), which belong to Amazon Web Services and are shared under CC BY-ND 2.0.
