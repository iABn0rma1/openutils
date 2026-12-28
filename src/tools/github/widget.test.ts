import { beforeEach, describe as group, expect, it, vi } from 'vitest'
import { contrast } from '../design/color'
import { EXAMPLE, STAGES } from './example'
import { analyze, highlights, languageColor } from './report'
import { address, describe, draw, embed, isLook, LOOKS, named, pack, snap, suggest, unpack, type Look, type Snap } from './widget'

const report = analyze(EXAMPLE)
const at = Date.UTC(2026, 11, 28)
const packed = pack(report, at)
const s = snap({ login: 'ada', name: 'Ada' }, report, at)
const parse = (svg: string) => {
  // A strict enough check without a DOM: tags balance and no bare & or < is left in the text.
  const open: string[] = []
  for (const [, end, tag, self] of svg.matchAll(/<(\/?)([a-zA-Z]+)[^<>]*?(\/?)>/g)) if (end) expect(open.pop()).toBe(tag); else if (!self) open.push(tag)
  expect(open).toEqual([])
  expect(svg.replace(/<[^<>]*>/g, '')).not.toMatch(/[<>]|&(?!amp;|lt;|gt;|quot;)/)
}

group('snapshot', () => {
  it('keeps what the picture needs and stays short', () => {
    expect(s).toMatchObject({ login: 'ada', name: 'Ada', date: '2026-12-28', stars: report.stars, repos: report.own.length, score: report.score })
    expect(s.years.map((y) => [y.year, y.repos.length])).toEqual(report.years.map((y) => [y.year, y.repos.length]))
    expect(packed.length).toBeLessThan(300)
  })
  it('draws the same picture again after being read back', () => expect(unpack('ada', 'Ada', pack({ ...report, years: s.years }, at))?.years).toEqual(s.years))
  it('limits very large accounts', () => {
    const many = { ...report, years: [{ year: 2020, stars: 0, repos: Array.from({ length: 900 }, () => EXAMPLE.repos[0]).map((r) => ({ ...r, created_at: '2020-05-01T00:00:00Z' })) }] }
    expect(snap({ login: 'a', name: null }, many, at).years[0].repos).toHaveLength(400)
  })
  it.each(['', 'x', packed.replace('1_', '2_'), packed.replace(/_\d+_20/, '_x_20'), `${packed}_x`, packed + '_Go_900', packed.replace('.', '.!!!'), '1_20269999_1_1_1_2020_', '1_20260101_1_1_101_2020_', `1_20260101_1_1_1_2020_${'.'.repeat(80)}`])('refuses %s', (bad) => expect(unpack('a', 'a', bad)).toBeNull())
})

const looks = Object.keys(LOOKS) as Look[]
const stage = (k: keyof typeof STAGES) => snap(STAGES[k].user, analyze(STAGES[k]), at)
const nobody: Snap = { ...s, stars: 0, repos: 0, languages: [], years: [{ year: 2026, repos: [], stars: 0 }] }
const crowd: Snap = { ...s, name: '田中太郎'.repeat(9), login: 'x'.repeat(39), repos: 400, years: Array.from({ length: 19 }, (_, i) => ({ year: 2008 + i, stars: 0, repos: Array.from({ length: 21 }, (_, k) => ({ ...EXAMPLE.repos[k], language: 'Jupyter Notebook', created_at: `${2008 + i}-0${1 + (k % 9)}-05T00:00:00Z` })) })), languages: [{ name: 'Jupyter Notebook', share: 1 }] }

group('every design', () => {
  for (const look of looks) for (const theme of ['dark', 'light'] as const) it(`${look} in ${theme} works for any account`, () => {
    for (const x of [nobody, stage('new'), stage('some'), stage('long'), { ...stage('new'), name: '</text><script>' }, crowd]) {
      const svg = draw(x, { look, theme, score: true, dated: true })
      parse(svg)
      expect(svg).not.toMatch(/NaN|undefined|Infinity|<script|href=/)
      expect(svg.length).toBeLessThan(140_000)
      if (look !== 'rings' && x.stars === 0) expect(svg).not.toMatch(/>0 (star|repo)/)
      if (look !== 'rings') expect(svg).toContain('As of 28 Dec 2026')
      expect(draw(x, { look, theme, score: true, dated: true })).toBe(svg)
    }
  })
  it('suggests a design that suits the account', () => {
    expect([nobody, stage('new'), stage('some'), stage('long')].map((x) => suggest(x).look)).toEqual(['garden', 'garden', 'skyline', 'card'])
    expect(suggest({ ...stage('some'), repos: 10 }).look).toBe('stars')
  })
  it('plants one flower for each repository', () => expect(draw(stage('new'), { look: 'garden', theme: 'dark', score: false }).match(/class="p"/g)).toHaveLength(5))
  it('moves gently, unless it is told not to or the reader wants less motion', () => {
    for (const look of looks) {
      const svg = draw(stage('some'), { look, theme: 'dark', score: false })
      expect(svg, look).toMatch(/ infinite[;}]/)
      expect(svg).toContain('@media(prefers-reduced-motion:reduce){*{animation:none!important}}')
      expect(svg).not.toMatch(/}\*{animation:none!important}<\/style>/)
      expect(draw(stage('some'), { look, theme: 'dark', score: false, still: true })).toMatch(/}\*{animation:none!important}<\/style>/)
    }
  })
  it('names every part on the page, without changing the picture', () => {
    const r = analyze(STAGES.some)
    const plain = stage('some')
    for (const look of ['garden', 'stars', 'skyline', 'card', 'rings'] as const) {
      const o = { look, theme: 'dark', score: false } as const
      const svg = draw(named(plain, r), o)
      expect([...svg.matchAll(/data-repo="([^"]+)"/g)].map((m) => m[1]).sort()).toEqual(r.own.map((x) => x.name).sort())
      expect(svg.replace(/ data-repo="[^"]+"/g, '')).toBe(draw(plain, o))
      expect(draw(plain, o)).not.toContain('data-repo')
    }
  })
  it('gives each part the right name', () => {
    const r = analyze(EXAMPLE)
    named(snap({ login: 'a', name: null }, r, at), r).years.forEach((y) => y.repos.forEach((x) => {
      const real = r.own.find((o) => o.name === x.name)!
      expect(Math.abs(Date.parse(real.created_at) - Date.parse(x.created_at))).toBeLessThan(6 * 86_400_000)
      expect(Math.abs(Math.log10(1 + real.stargazers_count) - Math.log10(1 + x.stargazers_count))).toBeLessThan(0.1)
    }))
  })
  it('knows only its own names', () => expect([isLook('garden'), isLook('constructor'), isLook(''), isLook(null)]).toEqual([true, false, false, false]))
})

group('picture', () => {
  for (const theme of ['dark', 'light'] as const) for (const look of ['card', 'rings'] as const) it(`${look} in ${theme} is valid and small`, () => {
    const svg = draw(s, { look, theme, score: true })
    parse(svg)
    expect(svg.length).toBeLessThan(60_000)
    expect(svg.match(/class="d"/g)).toHaveLength(report.own.length)
    expect(svg).not.toMatch(/<script|href=|url\((?!#g)/)
  })
  it('cannot be broken by a name', () => {
    for (const name of ['</text><script>alert(1)</script>', 'A & "B"', 'Zoë \u0000\u0008 \ud83c\udf33', '田中太郎'.repeat(12), 'W'.repeat(80)]) {
      const svg = draw({ ...s, name }, { look: 'card', theme: 'dark', score: false })
      parse(svg)
      expect(svg).not.toContain('<script')
      expect(svg).not.toMatch(/[\u0000\u0008]/)
    }
  })
  it('shows the score and the date only when asked', () => {
    const o = { look: 'card', theme: 'dark', score: false } as const
    expect(draw(s, o)).not.toMatch(/of 100|As of/)
    expect(draw(s, { ...o, score: true, dated: true })).toMatch(/of 100.*As of 28 Dec 2026/)
  })
  it('works for an empty account', () => {
    const empty: Snap = { ...s, stars: 0, repos: 0, languages: [], years: [{ year: 2026, repos: [], stars: 0 }] }
    parse(draw(empty, { look: 'card', theme: 'light', score: true }))
    expect(describe(empty)).toContain('GitHub: 0 repositories over 1 year')
    expect(draw(empty, { look: 'card', theme: 'dark', score: false })).not.toContain('stars')
  })
  it('text can be read on both themes', () => {
    for (const [bg, ...inks] of [['#46301f', '#fbf3ea', '#cdb9a6', '#ffb547'], ['#f8ecd9', '#2a1a0e', '#6b523c', '#8f4a00']]) for (const ink of inks) expect(contrast(ink, bg)).toBeGreaterThan(4.5)
    expect(languageColor('Go')).toBeTruthy()
  })
})

group('code to paste', () => {
  const user = { login: 'Ada-L', name: 'Ada (she) & "co"' }
  it('links back and follows the reader between light and dark', () => {
    const code = embed(user, packed, { look: 'card', theme: 'auto', score: true })
    parse(code.replace(/<(img|source)([^>]*)>/g, '<$1$2/>'))
    expect(code).toContain('/github-profile-analyzer#user=Ada-L"')
    expect(code).toContain('srcset="https://openutils.vercel.app/card/Ada-L.svg?score=1&amp;name=')
    expect(code).toContain('theme=light')
    expect(code).not.toMatch(/\n\s*\n/)
  })
  it('gives a plain picture for one theme', () => expect(embed(user, packed, { look: 'rings', theme: 'dark', score: true })).not.toMatch(/picture|score=/))
  it('survives the trip through an address', () => {
    const q = new URL(address(user, packed, { look: 'card', theme: 'dark', score: false })).searchParams
    expect(unpack('Ada-L', q.get('name')!, q.get('s')!)).toMatchObject({ name: user.name, stars: report.stars })
  })
})

group('server', () => {
  let card: typeof import('../../../api/card').card
  let time = at
  const seen: string[] = []
  const github = (status = 200) => (async (url: string, init: RequestInit) => {
    seen.push(`${url} ${new Headers(init.headers).get('authorization') ?? ''}`)
    return new Response(JSON.stringify(status !== 200 ? {} : url.includes('/repos') ? EXAMPLE.repos : { ...EXAMPLE.user, login: 'Ada' }), { status })
  }) as unknown as typeof fetch
  const ask = async (q: string, get = github()) => {
    const r = await card(new URL(`https://x/api/card?${q}`), get, () => time)
    expect(r.status).toBe(200)
    expect(r.headers.get('content-type')).toContain('image/svg+xml')
    const svg = await r.text()
    parse(svg)
    return { svg, cache: r.headers.get('vercel-cdn-cache-control')! }
  }
  beforeEach(async () => {
    vi.resetModules()
    vi.unstubAllEnvs()
    ;({ card } = await import('../../../api/card'))
    seen.length = 0
    time = at
  })
  it('draws live numbers, asks twice, then remembers', async () => {
    const { svg, cache } = await ask('user=ada')
    expect(svg).toContain('Wren Halloran')
    expect(svg).not.toContain('As of')
    expect(cache).toContain('max-age=86400')
    expect(seen).toHaveLength(2)
    await ask('user=ADA&theme=light&bust=1')
    expect(seen).toHaveLength(2)
  })
  it('draws the design in the address, and the first one for a name it does not know', async () => {
    expect((await ask('user=ada&look=garden')).svg).toContain('drawn as a garden')
    expect((await ask('user=ada&look=nope')).svg).toContain('drawn as tree rings')
  })
  it('keeps still when asked', async () => expect((await ask('user=ada&look=garden&still=1')).svg).toContain('}*{animation:none!important}</style>'))
  it('uses the token only when there is one', async () => {
    await ask('user=ada')
    expect(seen[0]).not.toContain('Bearer')
    vi.stubEnv('GITHUB_TOKEN', 'abc')
    await ask('user=bob')
    expect(seen.at(-1)).toContain('Bearer abc')
  })
  it('shows the dated snapshot when GitHub says no, and stops asking for a while', async () => {
    const q = `user=ada&name=Ada&s=${encodeURIComponent(packed)}`
    const { svg, cache } = await ask(q, github(403))
    expect(svg).toContain('As of 28 Dec 2026')
    expect(cache).toBe('max-age=1800')
    await ask('user=bob', github(403))
    expect(seen).toHaveLength(1)
    time += 6 * 60_000
    expect((await ask(q)).svg).not.toContain('As of')
  })
  it('prefers older live numbers to the snapshot', async () => {
    await ask('user=ada')
    time += 7 * 3_600_000
    expect((await ask(`user=ada&name=Old&s=${encodeURIComponent(packed)}`, github(500))).svg).toContain('Wren Halloran')
  })
  it('answers with a picture whatever happens', async () => {
    expect((await ask('user=nobody', github(404))).svg).toContain('No account called nobody')
    expect((await ask('user=ada&s=junk', github(500))).svg).toContain('Still growing')
    expect((await ask('user=%3Cscript%3E')).svg).toContain('not a GitHub username')
    expect((await ask('')).svg).toContain('not a GitHub username')
  })
})

group('what stands out', () => {
  it('finds the story in the example', () => expect(highlights(report).length).toBeGreaterThanOrEqual(3))
  it('says nothing about an empty account', () => expect(highlights(analyze({ ...EXAMPLE, repos: [], events: [] }))).toEqual([]))
  it('notices a change of language and a pause', () => {
    const r = (year: number, language: string, i: number) => ({ ...EXAMPLE.repos[0], id: year * 10 + i, name: `p${year}${i}`, created_at: `${year}-03-01T00:00:00Z`, pushed_at: `${year}-04-01T00:00:00Z`, language, stargazers_count: 0 })
    const h = highlights(analyze({ ...EXAMPLE, repos: [r(2017, 'Ruby', 1), r(2017, 'Ruby', 2), r(2021, 'Go', 1), r(2021, 'Go', 2)] }))
    expect(h.map((x) => x.title)).toEqual(['From Ruby to Go', 'Back in 2021'])
    expect(h[1].text).toContain('3 years')
  })
})
