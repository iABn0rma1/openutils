// Turns the client build into one static HTML file per page, so every tool is
// readable without JavaScript and by search engines.
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'

const dist = 'dist'
const { routes, notFound, render, site } = await import(
  pathToFileURL('dist-ssr/entry-server.js').href
)
const template = await readFile(join(dist, 'index.html'), 'utf8')
const manifest = JSON.parse(await readFile(join(dist, '.vite/manifest.json'), 'utf8'))

const esc = (s) =>
  s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

function preloads(file) {
  const js = new Set()
  const css = new Set()
  const visit = (key) => {
    const chunk = manifest[key]
    if (!chunk || js.has(chunk.file)) return
    js.add(chunk.file)
    chunk.css?.forEach((c) => css.add(c))
    chunk.imports?.forEach(visit)
  }
  visit(file)
  return [
    ...[...js].map((f) => `<link rel="modulepreload" fetchpriority="low" crossorigin href="/${f}" />`),
    ...[...css]
      .filter((f) => !template.includes(f))
      .map((f) => `<link rel="stylesheet" crossorigin href="/${f}" />`),
  ]
}

/**
 * The privacy promise, enforced: scripts can only talk to this site, so the browser
 * itself blocks sending your input anywhere else. API Playground may contact any
 * address, and GitHub Profile Analyzer may contact GitHub's public API.
 * Markdown Studio may also show pictures that a document links to.
 */
function policy(tool) {
  return [
    `default-src 'self'`,
    `script-src 'self'`,
    `style-src 'self' 'unsafe-inline'`,
    `img-src 'self' data: blob:${tool?.images ? ` ${tool.images}` : ''}`,
    `connect-src 'self'${tool?.network === 'any' ? ' https: http:' : tool?.network ? ` ${tool.network}` : ''}`,
    `worker-src 'self'`,
    `object-src 'none'`,
    `base-uri 'none'`,
    `form-action 'none'`,
  ].join('; ')
}

/** Each page has its own preview picture. Made by scripts/og.mjs. */
const image = (route) => `${site.url}/og/${route.path.slice(1) || 'home'}.jpg`

async function write(route, outFile, { index = true } = {}) {
  const { tool, view } = route
  const page = view ?? tool
  const url = site.url + (route.path === '/' ? '/' : route.path)
  const crumbs = [{ name: site.name, path: '/' }, tool, view].filter(Boolean)
  const ld = !index ? null : {
    '@context': 'https://schema.org',
    '@graph': page
      ? [
          {
            '@type': 'WebApplication',
            name: page.name,
            url,
            description: page.description,
            image: image(route),
            applicationCategory: tool.id === 'focus' ? 'ProductivityApplication' : tool.id === 'design' ? 'DesignApplication' : 'DeveloperApplication',
            operatingSystem: 'Any',
            browserRequirements: 'Requires JavaScript',
            isAccessibleForFree: true,
            offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
            author: { '@type': 'Person', name: site.author.name, url: site.author.url, email: site.author.email },
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: site.url + c.path })),
          },
        ]
      : [{ '@type': 'WebSite', name: site.name, url, description: route.description }],
  }
  const head = [
    `<meta http-equiv="Content-Security-Policy" content="${policy(tool)}" />`,
    `<title>${esc(route.title)}</title>`,
    `<meta name="description" content="${esc(route.description)}" />`,
    ...(index
      ? [
          `<link rel="canonical" href="${url}" />`,
          `<meta property="og:type" content="website" />`,
          `<meta property="og:site_name" content="${esc(site.name)}" />`,
          `<meta property="og:title" content="${esc(route.title)}" />`,
          `<meta property="og:description" content="${esc(route.description)}" />`,
          `<meta property="og:url" content="${url}" />`,
          `<meta property="og:image" content="${image(route)}" />`,
          `<meta property="og:image:width" content="1200" />`,
          `<meta property="og:image:height" content="630" />`,
          `<meta property="og:image:alt" content="${esc(page ? `${page.name}: ${page.what}` : `${site.name}, free online developer tools`)}" />`,
          `<meta name="twitter:card" content="summary_large_image" />`,
        ]
      : [`<meta name="robots" content="noindex" />`]),
    ...(ld
      ? [`<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`]
      : []),
    ...preloads(route.file),
  ].join('\n    ')

  const body = await render(route)
  const html = template.replace('<!--head-->', () => head).replace('<!--app-->', () => body)
  await mkdir(dirname(join(dist, outFile)), { recursive: true })
  await writeFile(join(dist, outFile), html)
}

for (const r of routes) await write(r, r.path === '/' ? 'index.html' : `${r.path.slice(1)}.html`)
await write(notFound, '404.html', { index: false })

await writeFile(
  join(dist, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${routes
    .map((r) => `  <url><loc>${site.url}${r.path}</loc></url>`)
    .join('\n')}\n</urlset>\n`,
)
await writeFile(join(dist, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${site.url}/sitemap.xml\n`)
await rm(join(dist, '.vite'), { recursive: true })
await rm('dist-ssr', { recursive: true })
console.log(`Prerendered ${routes.length + 1} pages`)
