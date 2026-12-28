import { site } from '../../site.js'
import { hex, lch } from '../design/color.js'
import type { Repo, User } from './github.js'
import { languageColor, OTHER, plural, type Report, type Year } from './report.js'
import { grow, SIZE } from './rings.js'

/**
 * The picture people put on their GitHub profile. The page draws it for the preview and
 * the server (api/card.ts) draws it for GitHub, from the same numbers.
 */
export interface Snap {
  login: string; name: string
  /** When the numbers were read, as 2026-12-28. */
  date: string
  stars: number; repos: number; score: number
  years: Year[]; languages: { name: string; share: number }[]
}
export type Look = 'card' | 'rings'
export type Theme = 'dark' | 'light'
export interface Options { look: Look; theme: Theme; score: boolean; /** Say how old the numbers are. */ dated?: boolean }

const ABC = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'
const MAX_DOTS = 400
const start = (year: number) => Date.UTC(year, 0)

/** Rounded the way a snapshot is, so a picture looks the same whichever one it is drawn from. */
export const snap = (user: Pick<User, 'login' | 'name'>, report: Report, at: number): Snap =>
  unpack(user.login, user.name || user.login, pack(report, at))!

/** Everything the picture needs, short enough for a web address: three letters for each repository. */
export function pack(report: Report, at: number): string {
  const languages = report.languages.filter((l) => l.name !== 'Other')
  let left = MAX_DOTS
  const years = report.years.map(({ year, repos }) => {
    const kept = [...repos].sort((a, b) => b.stargazers_count - a.stargazers_count).slice(0, left)
    left -= kept.length
    return kept.map((r) => {
      const when = Math.floor(((Date.parse(r.created_at) - start(year)) / (start(year + 1) - start(year))) * 62)
      const stars = Math.min(61, Math.round(Math.log10(1 + r.stargazers_count) * 9))
      const language = languages.findIndex((l) => l.name === r.language)
      return ABC[when] + ABC[stars] + (language < 0 ? 'z' : language)
    }).sort().join('') // By date, because the alphabet is in order.
  })
  return [1, new Date(at).toISOString().slice(0, 10).replace(/-/g, ''), report.stars, report.own.length, report.score, report.years[0].year, years.join('.'),
    ...languages.flatMap((l) => [l.name, Math.round(l.share * 100)])].join('_')
}

/** Reads a snapshot back. It comes from a web address, so anything odd is refused. */
export function unpack(login: string, name: string, s: string): Snap | null {
  const [version, day, stars, repos, score, first, dots, ...rest] = s.split('_')
  const list = dots?.split('.')
  if (version !== '1' || !/^20\d{6}$/.test(day) || ![stars, repos, score].every((n) => /^\d{1,9}$/.test(n)) || !/^20\d\d$/.test(first) || Number(score) > 100) return null
  if (!list || list.length > 60 || dots.length > MAX_DOTS * 3 + 60 || list.some((y) => !/^([\dA-Za-z]{2}[0-4z])*$/.test(y)) || rest.length > 10 || rest.length % 2) return null
  const date = `${day.slice(0, 4)}-${day.slice(4, 6)}-${day.slice(6)}`
  if (Number.isNaN(Date.parse(date))) return null
  const languages = Array.from({ length: rest.length / 2 }, (_, i) => ({ name: rest[i * 2].slice(0, 30), share: Number(rest[i * 2 + 1]) / 100 }))
  if (languages.some((l) => !l.name || !(l.share >= 0 && l.share <= 1))) return null
  const years = list.map((y, i): Year => {
    const year = Number(first) + i
    const found = (y.match(/.../g) ?? []).map((d) => ({
      created_at: new Date(start(year) + ((ABC.indexOf(d[0]) + 0.5) / 62) * (start(year + 1) - start(year))).toISOString(),
      stargazers_count: Math.round(10 ** (ABC.indexOf(d[1]) / 9)) - 1, language: languages[Number(d[2])]?.name ?? null,
    }) as Repo)
    return { year, repos: found, stars: 0 }
  })
  return { login, name: name.slice(0, 80), date, stars: Number(stars), repos: Number(repos), score: Number(score), years, languages }
}

const THEMES = {
  dark: { glow: '#46301f', bg: '#150e0a', edge: '#5a4332', ink: '#fbf3ea', soft: '#cdb9a6', accent: '#ffb547', wood: ['#452f1f', '#3a281b'], line: '#6d4d35', bark: '#8a6242', grain: '#5b402b', gap: '#2a1c12' },
  light: { glow: '#fffaf1', bg: '#f8ecd9', edge: '#d9bf9b', ink: '#2a1a0e', soft: '#6b523c', accent: '#8f4a00', wood: ['#f1dcbc', '#e9cfa8'], line: '#c39e6f', bark: '#80582f', grain: '#dcbd91', gap: '#fff6e6' },
}
const FONT = `-apple-system,BlinkMacSystemFont,'Segoe UI','Noto Sans',Helvetica,Arial,sans-serif`

// Characters XML does not allow would break the whole picture.
const esc = (s: string) => s.replace(/[^\t\n\r\x20-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
/** Fonts cannot be measured here, so this is a careful guess in units of the font size. */
const wide = (s: string) => [...s].reduce((n, c) => n + (c.codePointAt(0)! > 0x2e80 ? 1.05 : /[A-Zmw@%]/.test(c) ? 0.76 : /[ilj.,' ]/.test(c) ? 0.33 : 0.59), 0)
function fit(s: string, size: number, least: number, room: number) {
  const px = Math.max(least, Math.min(size, room / wide(s)))
  let t = [...s]
  while (t.length > 1 && wide(t.join('')) * px > room) t = t.slice(0, -1)
  return { px: Math.round(px * 10) / 10, text: t.length < [...s].length ? `${t.slice(0, -1).join('').trimEnd()}…` : s }
}
const short = (n: number) => (n < 10_000 ? n.toLocaleString('en-US') : Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(n))
/** Same hue, dark enough to see on pale wood. */
const onPale = (c: string) => {
  const o = lch(c)
  return o.l <= 0.58 ? c : hex({ ...o, l: 0.58 })
}
export const longDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

const wrap = (w: number, h: number, title: string, body: string, css = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(title)}" font-family="${FONT}"><title>${esc(title)}</title>${css && `<style>${css}</style>`}${body}</svg>`

// Everything is visible without the animation, so a reader that ignores it still shows the picture.
const GROW = `.r{transform-origin:${SIZE / 2}px ${SIZE / 2}px;animation:r .8s cubic-bezier(.2,.9,.3,1) both}@keyframes r{from{transform:scale(.35);opacity:0}}.d{animation:d .5s ease-out both}@keyframes d{from{opacity:0}}@media(prefers-reduced-motion:reduce){.r,.d{animation:none}}`

function trunk(s: Snap, theme: Theme, px: number) {
  const t = THEMES[theme]
  const { rings, dots } = grow(s.login, s.years, 48)
  const scale = px / SIZE
  const paint = (name: string | null) => {
    const c = name && s.languages.some((l) => l.name === name) ? languageColor(name) : OTHER
    return theme === 'light' ? onPale(c) : c
  }
  const last = rings.length - 1
  // Dots keep a size people can see, and share the room when there are many.
  const bigger = Math.min(1 / scale, 3.4) * (dots.length > 150 ? 0.42 : dots.length > 60 ? 0.55 : 0.68)
  const step = Math.min(90, 900 / rings.length)
  return [
    ...[...rings].reverse().map((r, k) => {
      const i = last - k
      return `<g class="r" style="animation-delay:${Math.round(i * step)}ms"><path d="${r.outer}" fill="${t.wood[i % 2]}" stroke="${i === last ? t.bark : t.line}" stroke-width="${i === last ? 9 : 2.4}"/>${r.grain.filter((_, n) => n % 2 === 0).map((g) => `<path d="${g}" fill="none" stroke="${t.grain}" stroke-width="1.6"/>`).join('')}</g>`
    }),
    `<circle cx="${SIZE / 2}" cy="${SIZE / 2}" r="7" fill="${t.bark}"/>`,
    ...dots.map((d) => `<circle class="d" style="animation-delay:${Math.round(500 + (d.year - rings[0].year) * step)}ms" cx="${d.x.toFixed(1)}" cy="${d.y.toFixed(1)}" r="${(d.r * bigger).toFixed(1)}" fill="${paint(d.repo.language)}" stroke="${t.gap}" stroke-width="2.4"/>`),
  ].join('')
}

export const SIZES: Record<Look, { w: number; h: number }> = { card: { w: 500, h: 220 }, rings: { w: 320, h: 320 } }

export const describe = (s: Snap) =>
  `${s.name} on GitHub: ${s.stars ? `${plural(s.stars, 'star')}, ` : ''}${plural(s.repos, 'repository', 'repositories')} over ${plural(s.years.length, 'year')}, drawn as tree rings`

export function draw(s: Snap, o: Options): string {
  const t = THEMES[o.theme]
  const { w, h } = SIZES[o.look]
  if (o.look === 'rings') return wrap(w, h, describe(s), `<g transform="scale(${w / SIZE})">${trunk(s, o.theme, w)}</g>`, GROW)

  const x = 238
  const room = 240
  const name = fit(s.name, 25, 15, room)
  const login = fit(`@${s.login}`, 13, 10, room)
  // Nobody wants a zero on their profile.
  const facts = [...(s.stars ? [[short(s.stars), s.stars === 1 ? 'star' : 'stars']] : []), [short(s.repos), s.repos === 1 ? 'repo' : 'repos'], [String(s.years.length), s.years.length === 1 ? 'year' : 'years'], ...(o.score ? [[String(s.score), 'of 100']] : [])]
  const colors = s.languages.map((l) => (o.theme === 'light' ? onPale(languageColor(l.name)) : languageColor(l.name)))
  const total = Math.max(1, s.languages.reduce((n, l) => n + l.share, 0))
  let at = x
  const bar = s.languages.map((l, i) => {
    const width = (l.share / total) * room
    const piece = `<rect x="${at.toFixed(1)}" y="141" width="${Math.max(1, width - 2).toFixed(1)}" height="8" rx="2" fill="${colors[i]}"/>`
    at += width
    return piece
  }).join('')
  const named: string[] = []
  let used = 0
  for (const [i, l] of s.languages.slice(0, 3).entries()) {
    const text = `${l.name} ${Math.round(l.share * 100)}%`
    used += wide(text) * 12 + 24
    if (i && used > room + 8) break
    named.push(`<tspan${i ? ' dx="9"' : ''} fill="${colors[i]}">●</tspan><tspan dx="4">${esc(text)}</tspan>`)
  }
  return wrap(w, h, describe(s), [
    `<defs><radialGradient id="g" cx="0.23" cy="0.5" r="0.75"><stop stop-color="${t.glow}"/><stop offset="1" stop-color="${t.bg}"/></radialGradient></defs>`,
    `<rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" rx="12" fill="url(#g)" stroke="${t.edge}"/>`,
    `<g transform="translate(8 6) scale(${208 / SIZE})">${trunk(s, o.theme, 208)}</g>`,
    `<g fill="${t.ink}">`,
    `<text x="${x}" y="44" font-size="${name.px}" font-weight="800">${esc(name.text)}</text>`,
    `<text x="${x}" y="64" font-size="${login.px}" fill="${t.soft}">${esc(login.text)}</text>`,
    ...facts.map(([n, what], i) => `<text x="${x + (i * room) / facts.length}" y="104" font-size="22" font-weight="800" fill="${i ? t.ink : t.accent}">${n}</text><text x="${x + (i * room) / facts.length}" y="121" font-size="12" fill="${t.soft}">${what}</text>`),
    bar,
    named.length ? `<text x="${x}" y="170" font-size="12">${named.join('')}</text>` : '',
    `<text x="${x}" y="202" font-size="10.5" fill="${t.soft}">${o.dated ? `As of ${longDate(s.date)} · ` : ''}${site.url.replace('https://', '')}</text>`,
    '</g>',
  ].join(''), GROW)
}

/** A card with only words, for when there is nothing to draw. */
export function sayOnCard(title: string, text: string, theme: Theme): string {
  const t = THEMES[theme]
  const { w, h } = SIZES.card
  return wrap(w, h, `${title}. ${text}`, `<rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" rx="12" fill="${t.bg}" stroke="${t.edge}"/><text x="32" y="104" font-size="22" font-weight="800" fill="${t.ink}">${esc(title)}</text><text x="32" y="132" font-size="14" fill="${t.soft}">${esc(text)}</text>`)
}

/** Where the picture lives. It carries a snapshot, to show when GitHub does not answer. */
export function address(user: Pick<User, 'login' | 'name'>, packed: string, o: Options): string {
  const q = new URLSearchParams()
  if (o.look !== 'card') q.set('look', o.look)
  if (o.theme !== 'dark') q.set('theme', o.theme)
  if (o.score && o.look === 'card') q.set('score', '1')
  if (user.name && user.name !== user.login) q.set('name', user.name.slice(0, 80))
  q.set('s', packed)
  return `${site.url}/card/${user.login}.svg?${q}`
}

const attr = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

/** What to paste into the README. */
export function embed(user: Pick<User, 'login' | 'name'>, packed: string, o: Omit<Options, 'theme'> & { theme: Theme | 'auto' }): string {
  const link = `${site.url}/github-profile-analyzer#user=${user.login}`
  const alt = `${user.login}'s GitHub years as tree rings`
  const src = (theme: Theme) => attr(address(user, packed, { ...o, theme }))
  const image = `<img alt="${attr(alt)}" src="${src(o.theme === 'auto' ? 'light' : o.theme)}" width="${SIZES[o.look].w}">`
  return o.theme === 'auto'
    ? `<a href="${link}">\n  <picture>\n    <source media="(prefers-color-scheme: dark)" srcset="${src('dark')}">\n    ${image}\n  </picture>\n</a>`
    : `<a href="${link}">\n  ${image}\n</a>`
}
