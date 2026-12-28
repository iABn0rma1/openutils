import { site } from '../../site'
import { contrast, inkOn, nearestReadable } from '../design/color'
import { safeUrl, type Portfolio } from './model'
import { baseCss, themeOf } from './themes'

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
const some = (html: string, wrap: (h: string) => string) => (html ? wrap(html) : '')
const paragraphs = (s: string) => s.split(/\n\s*\n|\n/).map((x) => x.trim()).filter(Boolean).map((x) => `<p>${esc(x)}</p>`).join('')
const link = (url: string, text: string, attrs = '') => {
  const href = safeUrl(url)
  return href ? `<a href="${esc(href)}"${attrs}>${esc(text)}</a>` : esc(text)
}

/** The theme's colours, adjusted so that every pair can be read whatever colour was picked. */
export function palette(p: Pick<Portfolio, 'theme' | 'color'>) {
  const t = themeOf(p.theme)
  const dark = contrast(t.paper, '#ffffff') > 4.5
  const picked = p.color || t.color
  const ink = dark ? '#e8edf2' : '#111418'
  return {
    paper: t.paper, ink, soft: dark ? '#a3b0bd' : '#4c5560', line: dark ? '#35404b' : '#cdd3d8',
    // On dark paper the colour itself is used for headings, so it has to stand out there.
    accent: dark ? nearestReadable(picked, t.paper, 4.5)! : picked,
    on: inkOn(dark ? nearestReadable(picked, t.paper, 4.5)! : picked).ink,
    link: nearestReadable(picked, t.paper, 4.5)!,
  }
}

/** The words of the page. Everything typed is escaped, and only web and mail links survive. */
export function renderBody(p: Portfolio): string {
  const names = p.name.trim().split(/\s+/)
  // The Poster theme sizes the name so that its longest word fills the page.
  const width = (n: string) => [...n].reduce((sum, c) => sum + (/[\u1100-\uffdc]/.test(c) ? 1.05 : /[mwMW@]/.test(c) ? 0.54 : /[iljtfr.,'’1-]/i.test(c) && c !== 'L' && !/[JTFR]/.test(c) ? 0.23 : /\p{Lu}/u.test(c) ? 0.43 : 0.36), 0)
  const longest = Math.max(0.5, ...names.map(width))
  const h1 = `<h1 style="--fit:${Math.min(40, Math.max(7, 88 / longest)).toFixed(1)}">${names.map((n) => `<span>${esc(n)}</span>`).join(' ')}</h1>`
  const photo = some(p.photo, (src) => `<img class="photo" src="${esc(src)}" alt="${esc(p.name)}" width="480" height="480">`)
  const intro = some(some(esc(p.role.trim()), (x) => `<p class="role">${x}</p>`) + some(esc(p.place.trim()), (x) => `<p class="place">${x}</p>`), (x) => `<div>${x}</div>`)
  const links = p.links.filter((l) => safeUrl(l.url)).map((l) => link(l.url, l.label.trim() || new URL(safeUrl(l.url)).hostname || l.url)).join('')
  const projects = p.projects.filter((x) => x.name.trim()).map((x) => {
    const tags = x.tags.map((t) => `<li>${esc(t)}</li>`).join('') + (x.stars ? `<li class="stars">${x.stars.toLocaleString('en-US')} ${x.stars === 1 ? 'star' : 'stars'}</li>` : '')
    return `<li class="project"><h3>${link(x.url, x.name)}</h3>${some(esc(x.about.trim()), (a) => `<p>${a}</p>`)}${some(tags, (t) => `<ul class="tags">${t}</ul>`)}</li>`
  }).join('')
  const jobs = p.jobs.filter((j) => j.title.trim() || j.place.trim()).map((j) =>
    `<li class="job"><p class="when">${esc(j.when)}</p><div><h3>${esc([j.title.trim(), j.place.trim()].filter(Boolean).join(', '))}</h3>${paragraphs(j.about)}</div></li>`).join('')
  const mail = safeUrl(p.email).startsWith('mailto:') ? link(p.email, p.email.trim(), ' class="mail"') : ''
  const credit = p.credit ? `<p class="credit">Made with <a href="${site.url}/portfolio-generator">${site.name}</a></p>` : ''
  // The side column of the Index theme shows the photo first, the others show it beside the introduction.
  const head = p.theme === 'index' ? `<div class="side">${photo}${h1}<div class="intro">${intro}</div>${some(links, (l) => `<nav class="links" aria-label="Links">${l}</nav>`)}</div>` : `${h1}${some(intro + photo, (x) => `<div class="intro">${x}</div>`)}${some(links, (l) => `<nav class="links" aria-label="Links">${l}</nav>`)}`
  return `<main class="${p.theme}"><header>${head}</header>${
    some(paragraphs(p.about), (x) => `<section class="about"><h2>About</h2><div class="body">${x}</div></section>`)}${
    some(projects, (x) => `<section class="work"><h2>Work</h2><ol>${x}</ol></section>`)}${
    some(jobs, (x) => `<section class="jobs"><h2>Experience</h2><ol>${x}</ol></section>`)}${
    some(p.skills.map((s) => `<li>${esc(s)}</li>`).join(''), (x) => `<section class="skills"><h2>Skills</h2><ul>${x}</ul></section>`)}${
    some(some(mail, (m) => `<h2>Get in touch</h2>${m}`) + credit, (x) => `<footer>${x}</footer>`)}</main>`
}

export function renderCss(p: Pick<Portfolio, 'theme' | 'color'>): string {
  const vars = Object.entries(palette(p)).map(([k, v]) => `--${k}: ${v};`).join(' ')
  return `:root { color-scheme: ${p.theme === 'console' ? 'dark' : 'light'}; ${vars} }${baseCss}${themeOf(p.theme).css}\n`
}

const summary = (p: Portfolio) => (p.about.trim() || [p.role, p.place].filter(Boolean).join(', ') || `Work by ${p.name}`).replace(/\s+/g, ' ').slice(0, 155)

/** The finished website in one file. It loads nothing from anywhere and has no scripts. */
export function renderPage(p: Portfolio, fonts = ''): string {
  const title = esc([p.name.trim(), p.role.trim()].filter(Boolean).join(', ') || 'Portfolio')
  const { accent, on } = palette(p)
  const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="${accent}"/><text x="16" y="23" font-family="sans-serif" font-weight="700" font-size="20" text-anchor="middle" fill="${on}">${esc([...p.name.trim()][0] ?? '')}</text></svg>`
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${esc(summary(p))}">
<meta property="og:type" content="website">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${esc(summary(p))}">
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(icon)}">
<style>
${fonts}${renderCss(p)}</style>
</head>
<body>
${renderBody(p)}
</body>
</html>
`
}
