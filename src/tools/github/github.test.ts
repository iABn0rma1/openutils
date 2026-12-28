import { describe, expect, it } from 'vitest'
import { EXAMPLE } from './example'
import { fetchProfile, GitHubError, readName, type Repo } from './github'
import { advice, analyze, languageColor } from './report'
import { grow, SIZE } from './rings'
import { contrast } from '../design/color'

const now = Date.UTC(2026, 11, 28, 12)
const user = { ...EXAMPLE.user, login: 'ada', public_repos: 2, created_at: '2025-06-01T00:00:00Z' }
const repo = (o: Partial<Repo> = {}): Repo => ({ ...EXAMPLE.repos[0], id: Math.random(), created_at: '2025-07-01T00:00:00Z', pushed_at: '2026-12-27T00:00:00Z', description: null, topics: [], license: null, language: null, stargazers_count: 0, forks_count: 0, ...o })
const profile = (o: object) => ({ user, repos: [], events: [], fetchedAt: now, ...o })

/** Answers like GitHub does. Values are a body, or [status, headers]. */
const server = (routes: Record<string, unknown>, seen: string[] = []) => (async (url: string) => {
  const path = url.replace('https://api.github.com', '')
  seen.push(path)
  const hit = Object.entries(routes).find(([k]) => path.startsWith(k))?.[1]
  if (typeof hit === 'function') return hit(path)
  if (Array.isArray(hit) && typeof hit[0] === 'number') return new Response('{}', { status: hit[0], headers: hit[1] })
  return hit === undefined ? new Response('{}', { status: 404 }) : new Response(JSON.stringify(hit))
}) as unknown as typeof fetch

describe('names', () => {
  it.each([['torvalds', 'torvalds'], [' @Ada-L ', 'Ada-L'], ['https://github.com/ada/repo?tab=x', 'ada'], ['github.com/ada', 'ada'], ['-ada', null], ['ada--l', null], ['a/../b c', 'a'], ['two words', null], ['', null], ['x'.repeat(40), null]])('%s', (s, want) => expect(readName(s)).toBe(want))
})

describe('asking GitHub', () => {
  it('uses three requests for a small account', async () => {
    const seen: string[] = []
    const p = await fetchProfile('ada', () => now, server({ '/users/ada/repos': [repo()], '/users/ada/events': [], '/users/ada': user }, seen))
    expect(seen).toHaveLength(3)
    expect(p.repos).toHaveLength(1)
  })
  it('stops at eight for a huge one, and still finds its best work', async () => {
    const seen: string[] = []
    const page = (r: unknown[]) => () => new Response(JSON.stringify(r), { headers: { link: '<x>; rel="next"' } })
    const star = repo({ id: 5, stargazers_count: 999 })
    const p = await fetchProfile('ada', () => now, server({ '/users/ada/repos': page([repo()]), '/users/ada/events': page([]), '/search': { items: [star, star] }, '/users/ada': { ...user, public_repos: 900 } }, seen))
    expect(seen).toHaveLength(8)
    expect(p.repos.filter((r) => r.id === 5)).toHaveLength(1)
    expect(analyze(p).partial).toBe(true)
  })
  it('explains every way it can fail', async () => {
    const say = (r: Record<string, unknown>) => fetchProfile('ada', () => now, server(r)).then(() => '', (e) => (expect(e).toBeInstanceOf(GitHubError), e.message))
    expect(await say({})).toMatch(/no GitHub account called ada/)
    expect(await say({ '/users/ada': [403, { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String(now / 1000 + 600) }] })).toMatch(/again in 10 minutes/)
    expect(await say({ '/users/ada': [429, { 'retry-after': '30' }] })).toMatch(/again in 1 minute\./)
    expect(await say({ '/users/ada': [500, {}] })).toMatch(/\(500\)/)
    await expect(fetchProfile('ada', () => now, (() => Promise.reject(new TypeError())) as never)).rejects.toThrow(/could not be reached/)
  })
  it('still reports when only the activity fails', async () => {
    expect((await fetchProfile('ada', () => now, server({ '/users/ada/repos': [repo()], '/users/ada/events': [500, {}], '/users/ada': user }))).events).toEqual([])
  })
})

describe('report', () => {
  it('leaves forks out of every number', () => {
    const r = analyze(profile({ repos: [repo({ stargazers_count: 5, language: 'Go' }), repo({ fork: true, stargazers_count: 900, language: 'C' })] }))
    expect(r).toMatchObject({ stars: 5, forks: 1, partial: false })
    expect(r.languages.map((l) => l.name)).toEqual(['Go'])
  })
  it('folds small languages into Other, and shares add up', () => {
    const r = analyze(profile({ repos: ['Go', 'Go', 'C', 'Rust', 'Java', 'PHP', 'Lua', 'Dart'].map((language) => repo({ language })) }))
    expect(r.languages).toHaveLength(6)
    expect(r.languages[5]).toMatchObject({ name: 'Other', count: 2 })
    expect(r.languages.reduce((n, l) => n + l.share, 0)).toBeCloseTo(1)
  })
  it('scores from 0 to 100 and shows its working', () => {
    const none = analyze(profile({ user: { ...user, name: null, bio: null, blog: '', location: null, company: null } }))
    expect(none.score).toBe(0)
    const full = analyze(profile({ repos: Array.from({ length: 4 }, () => repo({ name: 'ada', description: 'x', topics: ['a'], license: { spdx_id: 'MIT' }, stargazers_count: 400, created_at: '2025-07-01T00:00:00Z' })) }))
    expect(full.score).toBe(100)
    expect(advice(full.checks)).toEqual([])
    const some = analyze(profile({ user: { ...user, public_repos: 900 }, repos: [repo()] }))
    expect(some.checks[0].why).not.toMatch(/README/)
    const r = analyze(EXAMPLE)
    expect(r.checks.reduce((n, c) => n + c.max, 0)).toBe(100)
    expect(r.checks.reduce((n, c) => n + c.points, 0)).toBe(r.score)
    expect(advice(r.checks)).toHaveLength(3)
  })
  it('counts days without gaps, ending today', () => {
    const e = (d: string) => ({ type: 'PushEvent', created_at: `2026-12-${d}T23:59:00Z`, repo: { name: '' } })
    const r = analyze(profile({ events: [e('28'), e('25'), e('25')] }))
    expect(r.days.map((d) => d.count)).toEqual([2, 0, 0, 1])
    expect(r.kinds).toEqual([{ name: 'Pushes', count: 3 }])
    expect(analyze(profile({})).days).toEqual([])
  })
  it('keeps language colors visible on dark wood', () => { for (const l of ['C', 'Lua', 'Ruby', 'JavaScript', 'Unknown']) expect(contrast(languageColor(l), '#33241a')).toBeGreaterThan(3) })
})

describe('rings', () => {
  const r = analyze(EXAMPLE)
  const { rings, dots } = grow('example', r.years)
  const radius = (path: string) => path.slice(1, -1).split('L').map((p) => { const [x, y] = p.split(' ').map(Number); return Math.hypot(x - SIZE / 2, y - SIZE / 2) })
  it('has a ring for every year and a dot for every repository', () => {
    expect(rings.map((x) => x.year)).toEqual(Array.from({ length: 11 }, (_, i) => 2016 + i))
    expect(dots).toHaveLength(r.own.length)
  })
  it('never lets rings cross or leave the picture, whatever the name', () => {
    for (const name of ['a', 'torvalds', 'zz-top', 'example', 'q9']) for (const years of [r.years, Array.from({ length: 19 }, (_, i) => ({ year: 2008 + i, repos: i === 9 ? EXAMPLE.repos : [], stars: 0 }))]) {
      const all = grow(name, years).rings.map((x) => radius(x.outer))
      all.slice(1).forEach((o, i) => o.forEach((v, k) => expect(v).toBeGreaterThan(all[i][k])))
      expect(Math.max(...all.at(-1)!)).toBeLessThan(SIZE / 2)
    }
  })
  it('does not depend on the order GitHub answers in', () => expect(grow('a', r.years.map((y) => ({ ...y, repos: [...y.repos].reverse() })))).toEqual(grow('a', r.years)))
  it('puts January at the top and July at the bottom', () => {
    const y = (created_at: string) => grow('a', [{ year: 2026, repos: [repo({ created_at })], stars: 0 }]).dots[0].y
    expect(y('2026-01-01T00:00:00Z')).toBeLessThan(SIZE / 2 - 50)
    expect(y('2026-07-02T00:00:00Z')).toBeGreaterThan(SIZE / 2 + 50)
  })
  it('grows the same shape every time', () => expect(grow('ada', r.years)).toEqual(grow('ada', r.years)))
})
