// Takes the preview picture of every page, and the icons. Needs the preview server and Chrome.
// Usage: node scripts/og.mjs [base URL]. Run it again after a page changes its first view.
// ONLY=page,page limits it to those pages.
import { mkdir, readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'

const base = process.argv[2] ?? 'http://localhost:4173'
await mkdir('public/og', { recursive: true })
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL ?? 'chrome' })
const paths = [...(await (await fetch(`${base}/sitemap.xml`)).text()).matchAll(/<loc>https:\/\/[^/]+(\/[^<]*)<\/loc>/g)].map((m) => m[1])
const only = process.env.ONLY?.split(',')
const queue = paths.filter((p) => !only || only.includes(p.slice(1) || 'home'))
await Promise.all(Array.from({ length: 5 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce' })
  for (let path; (path = queue.shift()); ) {
    await page.goto(base + path, { waitUntil: 'networkidle' })
    // The name stays, the menu goes: links do not work in a picture.
    await page.addStyleTag({ content: 'header nav, header .btn { display: none !important } header { zoom: 1.25 }' })
    await page.waitForTimeout(1800)
    await page.screenshot({ path: `public/og/${path.slice(1) || 'home'}.jpg`, type: 'jpeg', quality: 82 })
  }
}))
const icon = await readFile('public/favicon.svg', 'utf8')
for (const [size, pad] of [[96, 0], [180, 0]]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } })
  await page.setContent(`<style>body{margin:0}svg{display:block;width:${size - pad}px;height:${size - pad}px}</style>${icon}`)
  await page.screenshot({ path: `public/icon-${size}.png`, omitBackground: true })
}
await browser.close()
console.log(`${paths.length} pictures`)
