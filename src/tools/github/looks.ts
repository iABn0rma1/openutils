import type { Repo } from './github.js'
import { languageColor, plural } from './report.js'
import { chance, seedOf } from './rings.js'
import { esc, fit, mark, onPale, short, wide, type Theme } from './svg.js'
import type { Snap } from './widget.js'

/** Card designs that look finished with one repository as well as with fifty. All are 500 by 220. */
interface Scene { body: string; css: string }
const W = 500
const H = 220
const n1 = (v: number) => v.toFixed(1)
const STILL = '@media(prefers-reduced-motion:reduce){*{animation:none!important}}'

const paints = (s: Snap, theme: Theme, other: string) => (r: Pick<Repo, 'language'>) => {
  if (!r.language || !s.languages.some((l) => l.name === r.language)) return other
  return theme === 'light' ? onPale(languageColor(r.language)) : languageColor(r.language)
}
const byDate = (s: Snap) => s.years.flatMap((y) => y.repos).sort((a, b) => a.created_at.localeCompare(b.created_at))
/** The best known ones when there is no room for all, still in order of date. */
const best = (all: Repo[], most: number) => {
  if (all.length <= most) return all
  const kept = new Set([...all].sort((a, b) => b.stargazers_count - a.stargazers_count || b.created_at.localeCompare(a.created_at)).slice(0, most))
  return all.filter((r) => kept.has(r))
}
const frame = (bg: string) => `<clipPath id="c"><rect width="${W}" height="${H}" rx="12"/></clipPath><g clip-path="url(#c)">${bg}`
const border = (edge: string) => `</g><rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="12" fill="none" stroke="${edge}"/>`
const text = (x: number, y: number, size: number, fill: string, s: string, more = '') => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}"${more}>${esc(s)}</text>`
const names = (s: Snap, room: number, size: number) => {
  const out: string[] = []
  for (const l of s.languages) {
    if (wide([...out, l.name].join(', ')) * size > room) break
    out.push(l.name)
  }
  return out.join(', ')
}
const heading = (s: Snap, x: number, y: number, room: number, ink: string, soft: string, size = 24) => {
  const name = fit(s.name, size, 15, room)
  const login = fit(`@${s.login}`, 13, 10, room)
  return text(x, y, name.px, ink, name.text, ' font-weight="800"') + text(x, y + 20, login.px, soft, login.text)
}
const facts = (s: Snap) => [s.stars && plural(s.stars, 'star'), plural(s.repos, 'repository', 'repositories'), s.years.length > 1 && plural(s.years.length, 'year')].filter(Boolean).join(', ')

const GARDEN = {
  dark: { sky: ['#12302c', '#0b1c1b'], soil: '#241a12', turf: '#2f6b41', stem: '#5fae6d', leaf: '#4b9a5c', heart: '#ffe9a8', ink: '#f2fbf3', soft: '#a9cbb8', soilInk: '#eadccb', edge: '#2c5148', light: '#fff3c4', other: '#e8d9ff' },
  light: { sky: ['#dff2f5', '#f7fbe9'], soil: '#6b4a30', turf: '#79b356', stem: '#3f8247', leaf: '#59a054', heart: '#ffe08a', ink: '#16301f', soft: '#45624f', soilInk: '#fff6ea', edge: '#b9d3b4', light: '#ffd45e', other: '#9a7bc0' },
}
/** A flower for each repository, in the order they were planted. */
export function garden(s: Snap, theme: Theme, foot: string): Scene {
  const c = GARDEN[theme]
  const paint = paints(s, theme, c.other)
  const random = chance(seedOf(s.login))
  const plants = best(byDate(s), 26)
  const ground = 176
  // A few plants stand together in the middle. Many fill the bed.
  const gap = Math.min(54, 440 / Math.max(1, plants.length))
  const left = W / 2 - (gap * (plants.length - 1)) / 2
  const size = Math.max(0.62, Math.min(1.25, gap / 30))
  const flower = (r: Repo, i: number) => {
    const x = left + i * gap + (random() - 0.5) * gap * 0.3
    const tall = (38 + random() * 22 + Math.min(22, Math.log10(1 + r.stargazers_count) * 11)) * Math.min(1.1, size + 0.15)
    const lean = (random() - 0.5) * 14
    const color = paint(r)
    const kind = Math.floor(random() * 3)
    const petals = kind === 0
      ? Array.from({ length: 6 }, (_, k) => `<ellipse cx="0" cy="-6.5" rx="3.6" ry="5.6" fill="${color}" transform="rotate(${k * 60})"/>`).join('') + `<circle r="3.4" fill="${c.heart}"/>`
      : kind === 1
        ? `<path d="M-7 -9Q-8 4 0 5Q8 4 7 -9L3.4 -4L0 -11L-3.4 -4Z" fill="${color}"/>`
        : Array.from({ length: 5 }, (_, k) => `<circle cx="0" cy="-5" r="4.6" fill="${color}" transform="rotate(${k * 72})"/>`).join('') + `<circle r="3" fill="${c.heart}"/>`
    const leafAt = -tall * 0.38
    return `<g transform="translate(${n1(x)} ${ground + 1})"><g class="p"${mark(r)} style="animation-delay:${Math.min(1200, i * 80)}ms"><path d="M0 0Q0 ${n1(-tall / 2)} ${n1(lean)} ${n1(-tall)}" fill="none" stroke="${c.stem}" stroke-width="${n1(2.4 * size)}" stroke-linecap="round"/><path d="M0 ${n1(leafAt)}q${i % 2 ? '9 -9 15 -3q-7 7 -15 3' : '-9 -9 -15 -3q7 7 15 3'}Z" fill="${c.leaf}"/><g transform="translate(${n1(lean)} ${n1(-tall)}) scale(${n1(size * 1.12)})">${petals}</g></g></g>`
  }
  const grass = Array.from({ length: 34 }, (_, i) => { const x = 8 + i * 14.6 + random() * 8; const h = 4 + random() * 6; return `M${n1(x)} ${ground + 1}q${n1(random() * 4 - 2)} ${n1(-h / 2)} ${n1(random() * 6 - 3)} ${n1(-h)}` }).join('')
  const bare = `<g transform="translate(${W / 2} ${ground + 1})"><g class="p"><path d="M0 0Q-1 -12 0 -24" fill="none" stroke="${c.stem}" stroke-width="3" stroke-linecap="round"/><path d="M0 -22q-6 -14 -20 -11q4 13 20 11ZM0 -22q5 -16 20 -14q-3 15 -20 14Z" fill="${c.leaf}"/></g></g>`
  const known = names(s, 190, 12)
  const since = s.years[0].year
  return {
    css: `.p{transform-origin:0 0;animation:p .9s cubic-bezier(.2,1.3,.4,1) both,w 6s ease-in-out infinite}@keyframes p{from{transform:scale(0)}}@keyframes w{0%,100%{rotate:0deg}30%{rotate:2.6deg}70%{rotate:-2deg}}${STILL}`,
    body: [
      `<defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="${c.sky[0]}"/><stop offset="1" stop-color="${c.sky[1]}"/></linearGradient></defs>`,
      frame(`<rect width="${W}" height="${H}" fill="url(#g)"/>`),
      theme === 'dark' ? `<path d="M462 22a17 17 0 1 0 12 27a14 14 0 0 1 -12 -27Z" fill="${c.light}"/>` : `<circle cx="456" cy="40" r="17" fill="${c.light}"/>`,
      `<path d="${grass}" fill="none" stroke="${c.turf}" stroke-width="2" stroke-linecap="round"/>`,
      plants.length ? plants.map(flower).join('') : bare,
      `<rect y="${ground}" width="${W}" height="${H - ground}" fill="${c.soil}"/><rect y="${ground}" width="${W}" height="4" fill="${c.turf}"/>`,
      heading(s, 24, 42, 380, c.ink, c.soft),
      text(24, 206, 12, c.soilInk, plants.length ? `${plural(s.repos, 'repository', 'repositories')} since ${since}${known && `, in ${known}`}` : 'Just planted. The first repository is on its way.', ' font-weight="600"'),
      text(W - 24, 206, 10.5, c.soilInk, foot, ' text-anchor="end"'),
      border(c.edge),
    ].join(''),
  }
}

const SKY = {
  dark: { bg: ['#1d2150', '#090b20'], line: '#7f89d6', faint: '#59609f', ink: '#f5f6ff', soft: '#b4badf', edge: '#343a75', other: '#ffffff' },
  light: { bg: ['#fdfcf6', '#eeecdf'], line: '#8890bd', faint: '#c3c3c9', ink: '#1b2050', soft: '#565b82', edge: '#cfccbb', other: '#6f74a0' },
}
/** Projects as stars, joined in the order they were made. */
export function starChart(s: Snap, theme: Theme, foot: string): Scene {
  const c = SKY[theme]
  const paint = paints(s, theme, c.other)
  const random = chance(seedOf(s.login))
  const shown = best(byDate(s), 22)
  const x0 = 214
  const x1 = 470
  const many = shown.length
  const placed: { x: number; y: number }[] = []
  const points = shown.map((r, i) => {
    // Of a few places near its turn, take the one with the most room that is not far from the last star.
    const tries = Array.from({ length: 24 }, () => ({
      x: Math.min(x1, Math.max(x0, x0 + ((x1 - x0) * (i + 0.5)) / many + (random() - 0.5) * (many > 6 ? 90 : 30))), y: 36 + random() * 140,
    }))
    const worth = (t: { x: number; y: number }) => {
      const last = placed.at(-1)
      return Math.min(46, ...placed.map((q) => Math.hypot(q.x - t.x, q.y - t.y))) - (last ? Math.max(0, Math.hypot(last.x - t.x, last.y - t.y) - 74) * 0.5 : 0)
    }
    const spot = many === 1 ? { x: 342, y: 104 } : tries.reduce((m, t) => (worth(t) > worth(m) ? t : m))
    placed.push(spot)
    return { r, ...spot, size: Math.min(8.5, (many > 14 ? 2.8 : 3.8) + Math.log10(1 + r.stargazers_count) * 1.6) }
  })
  const far = Array.from({ length: 70 }, () => `<circle cx="${n1(random() * W)}" cy="${n1(random() * H)}" r="${n1(0.4 + random() * 0.8)}" fill="${c.faint}"/>`).join('')
  const spark = (p: (typeof points)[number], i: number) => {
    const a = p.size * 2.1
    const b = p.size * 0.42
    const ray = `M0 ${n1(-a)}L${n1(b)} ${n1(-b)}L${n1(a)} 0L${n1(b)} ${n1(b)}L0 ${n1(a)}L${n1(-b)} ${n1(b)}L${n1(-a)} 0L${n1(-b)} ${n1(-b)}Z`
    return `<g transform="translate(${n1(p.x)} ${n1(p.y)})"><g class="s"${mark(p.r)} style="animation-delay:${Math.round((i * 1400) / many)}ms"><circle r="${n1(p.size * 2)}" fill="${paint(p.r)}" opacity="0.16"/><path class="t" style="animation-duration:${(3 + (i % 4) * 0.8).toFixed(1)}s" d="${ray}" fill="${paint(p.r)}"/><circle r="${n1(p.size * 0.62)}" fill="${paint(p.r)}"/></g></g>`
  }
  const known = names(s, 170, 12)
  return {
    css: `.s{animation:s .7s cubic-bezier(.3,1.6,.5,1) both}@keyframes s{from{transform:scale(0)}}.t{animation:t 4s ease-in-out infinite;animation-delay:inherit}@keyframes t{0%,100%{opacity:1}50%{opacity:.45}}.l{stroke-dasharray:1;animation:l 1.5s linear both}@keyframes l{from{stroke-dashoffset:1}}${STILL}`,
    body: [
      `<defs><radialGradient id="g" cx="0.7" cy="0.4" r="0.8"><stop stop-color="${c.bg[0]}"/><stop offset="1" stop-color="${c.bg[1]}"/></radialGradient></defs>`,
      frame(`<rect width="${W}" height="${H}" fill="url(#g)"/>`),
      `<g opacity="0.8">${far}</g>`,
      many > 1 ? `<path class="l" pathLength="1" d="M${points.map((p) => `${n1(p.x)} ${n1(p.y)}`).join('L')}" fill="none" stroke="${c.line}" stroke-width="1.2"/>` : '',
      points.map(spark).join(''),
      heading(s, 24, 48, 176, c.ink, c.soft),
      ...facts(s).split(', ').filter((f) => many || !f.startsWith('0')).map((f, i) => text(24, 104 + i * 19, 14, c.ink, f, ' font-weight="700"')),
      many ? known && text(24, 174, 12, c.soft, known) : text(24, 104, 14, c.ink, 'The first star is coming', ' font-weight="700"'),
      text(24, 202, 10.5, c.soft, foot),
      border(c.edge),
    ].join(''),
  }
}

const CITY = {
  dark: { bg: ['#2b1a44', '#e0674f'], stop: 1.25, wall: ['#1b1230', '#241a3d'], off: '#3b2d59', ink: '#fff5ee', soft: '#e3cfe0', ground: '#130c24', sun: '#ffc371', edge: '#4d3568', other: '#d9cfe6' },
  light: { bg: ['#cfe8ff', '#fff3dd'], stop: 1, wall: ['#ffffff', '#eef2f8'], off: '#d5dde8', ink: '#142a46', soft: '#42566f', ground: '#dfe6ee', sun: '#ffcf5c', edge: '#b7cbe0', other: '#8294ab' },
}
/** A building for each stretch of time, with a floor for each repository. */
export function skyline(s: Snap, theme: Theme, foot: string): Scene {
  const c = CITY[theme]
  const paint = paints(s, theme, c.other)
  const random = chance(seedOf(s.login))
  // Quarters for a short history, half years or whole years for a long one.
  const parts = s.years.length <= 3 ? 4 : s.years.length <= 7 ? 2 : 1
  const now = new Date(s.date)
  const blocks = s.years.flatMap((y) => Array.from({ length: parts }, (_, k) => ({
    year: y.year, first: k === 0, over: y.year === now.getUTCFullYear() && (k * 12) / parts > now.getUTCMonth(),
    repos: y.repos.filter((r) => Math.floor((new Date(r.created_at).getUTCMonth() * parts) / 12) === k),
  }))).filter((b) => !b.over)
  const start = Math.max(0, blocks.findIndex((b) => b.repos.length))
  const town = blocks.slice(start)
  const base = 184
  const slot = Math.min(58, 456 / town.length)
  const left = W / 2 - (slot * town.length) / 2
  const most = Math.max(1, ...town.map((b) => b.repos.length))
  const floor = Math.min(20, 92 / most)
  const house = (b: (typeof town)[number], i: number) => {
    const x = left + i * slot
    const w = slot - Math.min(5, slot * 0.14)
    const delay = `style="animation-delay:${Math.round((i * 700) / town.length)}ms"`
    // A quiet stretch is a park, not a hole.
    if (!b.repos.length) return `<g transform="translate(${n1(x + w / 2)} ${base})"><g class="b" ${delay}><rect x="-1" y="-7" width="2" height="7" fill="${c.off}"/><circle cy="-11" r="${n1(Math.min(7, w * 0.34))}" fill="${c.off}"/></g></g>`
    const h = b.repos.length * floor + 10
    const panes = Math.max(1, Math.min(4, Math.floor(w / 11)))
    const pane = Math.min(7, (w - 6) / panes - 2.5)
    const rows = b.repos.map((r, f) => `<g${mark(r)}>${Array.from({ length: panes }, (_, k) => {
      const px = w / 2 - (panes * (pane + 2.5) - 2.5) / 2 + k * (pane + 2.5)
      // One window at least is lit on every floor.
      const always = k === (f + i) % panes
      const lit = always || random() > 0.35
      const blinks = lit && !always && (i * 7 + f * 3 + k * 5) % 4 === 0
      return `<rect x="${n1(px)}" y="${n1(-(f + 1) * floor - 1)}" width="${n1(pane)}" height="${n1(floor * 0.62)}" rx="1" fill="${lit ? paint(r) : c.off}"${blinks ? ` class="o" style="animation-delay:${((i * 37 + f * 53 + k * 29) % 90) / 10 + 2}s"` : ''}/>`
    }).join('')}</g>`).join('')
    const roof = h > 60 && i % 3 === 0 ? `<path d="M${n1(w / 2)} ${n1(-h)}v-12" stroke="${c.wall[i % 2]}" stroke-width="2"/>` : i % 3 === 1 ? `<rect x="${n1(w * 0.25)}" y="${n1(-h - 5)}" width="${n1(w * 0.5)}" height="6" fill="${c.wall[i % 2]}"/>` : ''
    return `<g transform="translate(${n1(x)} ${base})"><g class="b" ${delay}>${roof}<rect y="${n1(-h)}" width="${n1(w)}" height="${n1(h)}" rx="1.5" fill="${c.wall[i % 2]}"${theme === 'light' ? ` stroke="${c.edge}" stroke-width="0.8"` : ''}/>${rows}</g></g>`
  }
  const crane = `<g transform="translate(${W / 2} ${base})"><g class="b"><path d="M0 0V-70M-26 -70H44M0 -84L-26 -70M0 -84L44 -70M0 -84V-70M34 -70v26" fill="none" stroke="${c.ink}" stroke-width="2.5"/><rect x="26" y="-44" width="16" height="9" fill="${c.sun}"/></g></g>`
  return {
    css: `.b{transform-origin:0 0;animation:b .8s cubic-bezier(.2,.9,.3,1) both}@keyframes b{from{transform:scaleY(0)}}.o{animation:o 11s linear infinite}@keyframes o{0%,48%,92%,100%{opacity:1}52%,88%{opacity:.15}}${STILL}`,
    body: [
      `<defs><linearGradient id="g" x2="0" y2="${c.stop}"><stop stop-color="${c.bg[0]}"/><stop offset="1" stop-color="${c.bg[1]}"/></linearGradient></defs>`,
      frame(`<rect width="${W}" height="${H}" fill="url(#g)"/>`),
      `<circle cx="404" cy="96" r="30" fill="${c.sun}" opacity="0.9"/>`,
      s.repos ? town.map(house).join('') : crane,
      `<rect y="${base}" width="${W}" height="${H - base}" fill="${c.ground}"/>`,
      heading(s, 24, 40, 330, c.ink, c.soft, 23),
      text(24, 206, 12, c.ink, s.repos ? facts(s) : 'Under construction', ' font-weight="600"'),
      text(W - 24, 206, 10.5, c.soft, foot, ' text-anchor="end"'),
      border(c.edge),
    ].join(''),
  }
}

const LAYERS = {
  dark: { bg: '#101418', off: '#273039', ink: '#f4f7fa', soft: '#a8b4c0', edge: '#35404b' },
  light: { bg: '#ffffff', off: '#e6ebf0', ink: '#13181d', soft: '#55606b', edge: '#cdd5dd' },
}
/** What someone builds with, as solid layers. */
export function languages(s: Snap, theme: Theme, foot: string): Scene {
  const c = LAYERS[theme]
  const list = s.languages.slice(0, 5)
  const tall = 176
  const x = 216
  const w = 262
  const gap = 4
  // Every layer has room for its name, and the rest is shared out by size.
  const least = 24
  const spare = tall - gap * (list.length - 1) - least * list.length
  const total = list.reduce((n, l) => n + l.share, 0) || 1
  let y = 22
  let shape = ''
  const layers = list.map((l, i) => {
    const h = least + (spare * l.share) / total
    const size = Math.min(26, Math.max(13, h * 0.42))
    const color = theme === 'light' ? onPale(languageColor(l.name)) : languageColor(l.name)
    const on = theme === 'light' ? '#ffffff' : '#0d1115'
    const share = `${Math.round(l.share * 100)}%`
    const name = fit(l.name, size, 11, w - 36 - wide(share) * Math.min(size, 16))
    const mid = y + h / 2
    const row = `<g class="y" data-language="${esc(l.name)}" style="animation-delay:${i * 110}ms"><rect x="${x}" y="${n1(y)}" width="${w}" height="${n1(h)}" rx="5" fill="${color}"/>${text(x + 14, Math.round(mid + name.px * 0.35), name.px, on, name.text, ' font-weight="800"')}${text(x + w - 14, Math.round(mid + Math.min(size, 16) * 0.35), Math.min(size, 16), on, share, ' font-weight="700" text-anchor="end"')}</g>`
    shape += `<rect x="${x}" y="${n1(y)}" width="${w}" height="${n1(h)}" rx="5"/>`
    y += h + gap
    return row
  }).join('')
  const none = `<rect x="${x}" y="22" width="${w}" height="${tall}" rx="5" fill="${c.off}"/>${text(x + w / 2, 106, 16, c.ink, 'First language', ' font-weight="800" text-anchor="middle"')}${text(x + w / 2, 126, 12, c.soft, 'coming soon', ' text-anchor="middle"')}`
  return {
    css: `.y{animation:y .6s cubic-bezier(.2,.9,.3,1) both}@keyframes y{from{transform:translateX(40px);opacity:0}}.h{opacity:0;animation:h 9s ease-in-out 2s infinite}@keyframes h{0%{transform:none;opacity:1}30%,100%{transform:translateX(420px);opacity:1}}${STILL}`,
    body: [
      frame(`<rect width="${W}" height="${H}" fill="${c.bg}"/>`),
      heading(s, 24, 48, 174, c.ink, c.soft),
      text(24, 118, 30, c.ink, short(s.repos), ' font-weight="800"'), text(24, 137, 12, c.soft, s.repos === 1 ? 'repository' : 'repositories'),
      list.length > 1 ? text(24, 164, 12, c.ink, `${plural(s.languages.length, 'main language')}`, ' font-weight="600"') : '',
      list.length ? `${layers}<clipPath id="k">${shape}</clipPath><linearGradient id="g"><stop stop-color="#fff" stop-opacity="0"/><stop offset="0.5" stop-color="#fff" stop-opacity="0.2"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><g clip-path="url(#k)"><path class="h" d="M${x - 90} 0h70l-40 220h-70Z" fill="url(#g)"/></g>` : none,
      text(24, 198, 10.5, c.soft, foot),
      border(c.edge),
    ].join(''),
  }
}
