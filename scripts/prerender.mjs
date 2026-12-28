// Turns the client build into one static HTML file per page, so every tool is
// readable without JavaScript and by search engines.
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'

const dist = 'dist'
const { routes, notFound, render, site, tools } = await import(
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
    ...[...js].map((f) => `<link rel="modulepreload" crossorigin href="/${f}" />`),
    ...[...css]
      .filter((f) => !template.includes(f))
      .map((f) => `<link rel="stylesheet" crossorigin href="/${f}" />`),
  ]
}

/**
 * The privacy promise, enforced: scripts can only talk to this site, so the browser
 * itself blocks sending your input anywhere else. API Playground may contact any
 * address, and the two tools that read GitHub profiles may contact GitHub's public API.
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

async function write(route, outFile, { index = true } = {}) {
  const tool = tools.find((t) => t.path === route.path)
  const url = site.url + (route.path === '/' ? '/' : route.path)
  const ld = tool && {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: `${tool.name} by ${site.name}`,
    url,
    description: tool.description,
    applicationCategory: 'DeveloperApplication',
    operatingSystem: 'Any',
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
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
          `<meta property="og:image" content="${site.url}/og.png" />`,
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
