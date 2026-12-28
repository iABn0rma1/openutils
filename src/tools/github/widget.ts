import { site } from '../../site.js'
import type { Repo, User } from './github.js'
import { languageColor, OTHER, plural, type Report, type Year } from './report.js'
import { garden, languages, skyline, starChart } from './looks.js'
import { grow, SIZE } from './rings.js'
import { esc, fit, longDate, mark, onPale, short, THEMES, wide, wrap, type Theme } from './svg.js'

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
/** 'card' is the tree rings card. It keeps that name because it is in READMEs already. */
export type Look = 'garden' | 'stars' | 'skyline' | 'languages' | 'card' | 'rings'
export const LOOKS: Record<Look, { name: string; as: string; about: string }> = {
  garden: { name: 'Garden', as: 'a garden', about: 'Every repository is a flower.' },
  stars: { name: 'Constellation', as: 'a constellation', about: 'Your projects, joined in the order you made them.' },
  skyline: { name: 'Skyline', as: 'a city skyline', about: 'Every repository adds a floor.' },
  languages: { name: 'Languages', as: 'layers of languages', about: 'What you build with, and no star count.' },
  card: { name: 'Tree rings', as: 'tree rings', about: 'A ring for every year.' },
  rings: { name: 'Rings only', as: 'tree rings', about: 'Just the picture, without words.' },
}
export const isLook = (s: string | null): s is Look => !!s && Object.hasOwn(LOOKS, s)
export type { Theme }
export { longDate }
export interface Options { look: Look; theme: Theme; score: boolean; /** Say how old the numbers are. */ dated?: boolean; /** No movement at all. */ still?: boolean }

const ABC = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'
const MAX_DOTS = 400
const start = (year: number) => Date.UTC(year, 0)

/** Rounded the way a snapshot is, so a picture looks the same whichever one it is drawn from. */
export const snap = (user: Pick<User, 'login' | 'name'>, report: Report, at: number): Snap =>
  unpack(user.login, user.name || user.login, pack(report, at))!

/** Each year's repositories with their three letters, in the order they are drawn. */
function letters(report: Report): { repo: Repo; code: string }[][] {
  const languages = report.languages.filter((l) => l.name !== 'Other')
  let left = MAX_DOTS
  return report.years.map(({ year, repos }) => {
    const kept = [...repos].sort((a, b) => b.stargazers_count - a.stargazers_count).slice(0, left)
    left -= kept.length
    return kept.map((repo) => {
      const when = Math.floor(((Date.parse(repo.created_at) - start(year)) / (start(year + 1) - start(year))) * 62)
      const stars = Math.min(61, Math.round(Math.log10(1 + repo.stargazers_count) * 9))
      const language = languages.findIndex((l) => l.name === repo.language)
      return { repo, code: ABC[when] + ABC[stars] + (language < 0 ? 'z' : language) }
    }).sort((a, b) => (a.code < b.code ? -1 : a.code > b.code ? 1 : 0)) // By date, because the alphabet is in order.
  })
}

/** Everything the picture needs, short enough for a web address: three letters for each repository. */
export function pack(report: Report, at: number): string {
  const languages = report.languages.filter((l) => l.name !== 'Other')
  const years = letters(report).map((y) => y.map((r) => r.code).join(''))
  return [1, new Date(at).toISOString().slice(0, 10).replace(/-/g, ''), report.stars, report.own.length, report.score, report.years[0].year, years.join('.'),
    ...languages.flatMap((l) => [l.name, Math.round(l.share * 100)])].join('_')
}

/** The same picture with its parts named, so the page can say what the pointer is on. GitHub shows a plain picture. */
export function named(s: Snap, report: Report): Snap {
  const all = letters(report)
  return { ...s, years: s.years.map((y, i) => ({ ...y, repos: y.repos.map((r, k) => ({ ...r, name: all[i][k].repo.name })) })) }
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

// Everything is visible without the animation, so a reader that ignores it still shows the picture.
const GROW = `.r{transform-origin:${SIZE / 2}px ${SIZE / 2}px;animation:r .8s cubic-bezier(.2,.9,.3,1) both}@keyframes r{from{transform:scale(.35);opacity:0}}.d{animation:d .5s ease-out both}@keyframes d{from{opacity:0}}.h{transform-origin:${SIZE / 2}px ${SIZE / 2}px;opacity:0;animation:h 8s ease-out 2.5s infinite}@keyframes h{0%{transform:scale(.05);opacity:.9}55%,100%{transform:scale(1);opacity:0}}@media(prefers-reduced-motion:reduce){*{animation:none!important}}`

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
    // A ring of light that travels from the first year to this one.
    `<circle class="h" cx="${SIZE / 2}" cy="${SIZE / 2}" r="300" fill="none" stroke="${t.accent}" stroke-width="2.5" vector-effect="non-scaling-stroke"/>`,
    ...dots.map((d) => `<circle class="d"${mark(d.repo)} style="animation-delay:${Math.round(500 + (d.year - rings[0].year) * step)}ms" cx="${d.x.toFixed(1)}" cy="${d.y.toFixed(1)}" r="${(d.r * bigger).toFixed(1)}" fill="${paint(d.repo.language)}" stroke="${t.gap}" stroke-width="2.4"/>`),
  ].join('')
}

const CARD = { w: 500, h: 220 }
export const SIZES: Record<Look, { w: number; h: number }> = { garden: CARD, stars: CARD, skyline: CARD, languages: CARD, card: CARD, rings: { w: 320, h: 320 } }

/** The design that suits what is there, so a new account does not get an empty tree. */
export function suggest(s: Snap): { look: Look; why: string } {
  if (s.repos < 8) return { look: 'garden', why: 'It looks full with only a few repositories, and grows with each new one.' }
  if (s.repos >= 15 && s.years.length >= 5) return { look: 'card', why: `${s.years.length} years make a good set of rings.` }
  if (s.repos >= 15) return { look: 'skyline', why: `${s.repos} repositories make a real skyline.` }
  return { look: 'stars', why: `${s.repos} projects make a clear constellation.` }
}

export const describe = (s: Snap, look: Look = 'card') =>
  `${s.name} on GitHub: ${s.stars ? `${plural(s.stars, 'star')}, ` : ''}${plural(s.repos, 'repository', 'repositories')} over ${plural(s.years.length, 'year')}, drawn as ${LOOKS[look].as}`

const STILL = '*{animation:none!important}'
export function draw(s: Snap, o: Options): string {
  const calm = o.still ? STILL : ''
  const t = THEMES[o.theme]
  const { w, h } = SIZES[o.look]
  if (o.look === 'rings') return wrap(w, h, describe(s), `<g transform="scale(${w / SIZE})">${trunk(s, o.theme, w)}</g>`, GROW + calm)

  const foot = `${o.dated ? `As of ${longDate(s.date)} · ` : ''}${site.url.replace('https://', '')}`
  const scene = { garden, stars: starChart, skyline, languages }[o.look as 'garden']
  if (scene) {
    const { body, css } = scene(s, o.theme, foot)
    return wrap(w, h, describe(s, o.look), body, css + calm)
  }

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
    used += wide(text) * 12 + 16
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
    `<text x="${x}" y="202" font-size="10.5" fill="${t.soft}">${foot}</text>`,
    '</g>',
  ].join(''), GROW + calm)
}

/** A card with only words, for when there is nothing to draw. */
export function sayOnCard(title: string, text: string, theme: Theme): string {
  const t = THEMES[theme]
  const { w, h } = CARD
  return wrap(w, h, `${title}. ${text}`, `<rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" rx="12" fill="${t.bg}" stroke="${t.edge}"/><text x="32" y="104" font-size="22" font-weight="800" fill="${t.ink}">${esc(title)}</text><text x="32" y="132" font-size="14" fill="${t.soft}">${esc(text)}</text>`)
}

/** Where the picture lives. It carries a snapshot, to show when GitHub does not answer. */
export function address(user: Pick<User, 'login' | 'name'>, packed: string, o: Options): string {
  const q = new URLSearchParams()
  if (o.look !== 'card') q.set('look', o.look)
  if (o.theme !== 'dark') q.set('theme', o.theme)
  if (o.score && o.look === 'card') q.set('score', '1')
  if (o.still) q.set('still', '1')
  if (user.name && user.name !== user.login) q.set('name', user.name.slice(0, 80))
  q.set('s', packed)
  return `${site.url}/card/${user.login}.svg?${q}`
}

const attr = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

/** What to paste into the README. */
export function embed(user: Pick<User, 'login' | 'name'>, packed: string, o: Omit<Options, 'theme'> & { theme: Theme | 'auto' }): string {
  const link = `${site.url}/github-profile-analyzer#user=${user.login}`
  const alt = `${user.login}'s GitHub repositories, drawn as ${LOOKS[o.look].as}`
  const src = (theme: Theme) => attr(address(user, packed, { ...o, theme }))
  // The tooltip is all a picture on GitHub can do when the pointer is on it.
  const image = `<img alt="${attr(alt)}" title="${attr(`Open ${user.login}'s report`)}" src="${src(o.theme === 'auto' ? 'light' : o.theme)}" width="${SIZES[o.look].w}">`
  return o.theme === 'auto'
    ? `<a href="${link}">\n  <picture>\n    <source media="(prefers-color-scheme: dark)" srcset="${src('dark')}">\n    ${image}\n  </picture>\n</a>`
    : `<a href="${link}">\n  ${image}\n</a>`
}
