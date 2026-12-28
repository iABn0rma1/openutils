import { describe, expect, it } from 'vitest'
import { contrast } from '../design/color'
import type { Profile, Repo } from '../github/github'
import { EXAMPLE } from './example'
import { fromGitHub, readPortfolio, safeUrl, splitList } from './model'
import { palette, renderBody, renderPage } from './render'
import { THEMES } from './themes'

const repo = (name: string, o: Partial<Repo> = {}): Repo => ({ id: 1, name, html_url: '', description: 'x', fork: false, archived: false, created_at: '2024-01-01T00:00:00Z', pushed_at: '2025-01-01T00:00:00Z', homepage: null, has_pages: false, stargazers_count: 0, forks_count: 0, language: null, topics: [], license: null, ...o })
const profile = (repos: Repo[], user: Partial<Profile['user']> = {}): Profile => ({ repos, events: [], fetchedAt: 0, user: { login: 'Ada-L', name: 'Ada', type: 'User', avatar_url: '', html_url: '', bio: null, company: null, location: null, blog: null, public_repos: 1, followers: 0, created_at: '', ...user } })
const look = { theme: 'index', color: '#123456', credit: false } as const

describe('links', () => {
  it.each([
    ['https://a.test/x', 'https://a.test/x'], ['a.test', 'https://a.test/'], ['me@a.test', 'mailto:me@a.test'], ['//a.test', 'https://a.test/'], ['a.test:8080/x', 'https://a.test:8080/x'], ['', ''],
    ['javascript:alert(1)', ''], [' JaVaScRiPt:alert(1)', ''], ['data:text/html,x', ''], ['java\nscript:alert(1)//a.b', ''], ['just words', ''], ['vbscript:x', ''], ['file:///etc/x', ''],
  ])('%j becomes %j', (a, b) => expect(safeUrl(a)).toBe(b))
})

describe('colours', () => {
  it.each(THEMES.map((t) => t.id))('%s can be read in any colour', (theme) => {
    for (const color of ['', '#ffffff', '#000000', '#ffff00', '#777777', '#ff0000', '#0000ff', '#101418']) {
      const c = palette({ theme, color })
      for (const [a, b] of [['ink', 'paper'], ['soft', 'paper'], ['link', 'paper'], ['on', 'accent']] as const) expect(contrast(c[a], c[b]), `${a} on ${b} with ${color}`).toBeGreaterThanOrEqual(4.5)
    }
  })
})

describe('the page', () => {
  it('escapes everything that was typed', () => {
    const bad = '"><img src=x onerror=alert(1)>\'&'
    const html = renderPage({ ...EXAMPLE, name: bad, role: bad, place: bad, about: bad, email: bad, photo: '', credit: true, skills: [bad], links: [{ label: bad, url: 'https://a.test/"onclick="x' }, { label: 'no', url: 'javascript:alert(1)' }], projects: [{ name: bad, about: bad, url: 'javascript:alert(1)', tags: [bad], stars: 1 }], jobs: [{ title: bad, place: bad, when: bad, about: bad }] })
    expect(html).not.toContain('<img')
    expect(html).not.toMatch(/<[^>]*\sonclick=/)
    expect(html).not.toContain('javascript:')
    expect(html).toContain('1 star<')
  })
  it('loads nothing from anywhere', () => {
    for (const t of THEMES) expect(renderPage({ ...EXAMPLE, theme: t.id })).not.toMatch(/<script|<link rel="stylesheet|@import|url\(|<img[^>]+https?:/)
  })
  it('leaves out sections that are empty', () => {
    const html = renderBody({ ...EXAMPLE, about: ' ', projects: [], jobs: [], skills: [], email: '', links: [], role: '', place: '' })
    expect(html.replace(/--fit:[\d.]+/, '--fit:27.0')).toBe('<main class="poster"><header><h1 style="--fit:27.0"><span>Mara</span> <span>Lindqvist</span></h1></header></main>')
  })
  it('works without a name', () => expect(renderPage({ ...EXAMPLE, name: '', role: '' })).toContain('<title>Portfolio</title>'))
})

describe('import', () => {
  it('picks real projects and invents nothing', () => {
    const p = fromGitHub(profile([
      repo('forked', { fork: true, stargazers_count: 999 }), repo('old', { archived: true }), repo('Ada-L'), repo('ada-l.github.io'),
      repo('quiet', { description: null }), repo('star', { stargazers_count: 50, language: 'Go', topics: ['command-line', 'go'], homepage: 'star.test' }), repo('b', { description: ':zap: Fast at 10:30:15 :+1x: :rocket:', language: 'Go', topics: ['command-line'] }),
    ], { bio: ' Hi ', blog: 'ada@x.test' }), 'data:p', look)
    expect(p.projects.map((x) => x.name)).toEqual(['star', 'b', 'quiet'])
    expect(p.projects[0]).toMatchObject({ url: 'https://star.test/', tags: ['Go', 'command line'], stars: 50 })
    expect(p).toMatchObject({ name: 'Ada', role: '', about: 'Hi', email: 'ada@x.test', jobs: [], skills: ['Go', 'command line'], theme: 'index', color: '#123456', photo: 'data:p' })
    expect(p.projects[1].about).toBe('Fast at 10:30:15 :+1x:')
    expect(p.links).toEqual([{ label: 'GitHub', url: 'https://github.com/Ada-L' }])
  })
  it('keeps the look of the last draft and none of its words', () => {
    const p = fromGitHub(profile([]), '', { ...EXAMPLE, theme: 'console', credit: true })
    expect(p).toMatchObject({ name: 'Ada', role: '', about: '', projects: [], jobs: [], skills: [], theme: 'console', credit: true })
  })
  it('copes with an empty account', () => expect(renderBody(fromGitHub(profile([], { name: null }), '', look))).toContain('Ada-L'))
})

describe('reading files', () => {
  it('survives a round trip', () => expect(readPortfolio(JSON.parse(JSON.stringify(EXAMPLE)))).toEqual(EXAMPLE))
  it('refuses or repairs the rest', () => {
    for (const v of [null, 1, {}, { name: 'x' }, []]) expect(readPortfolio(v)).toBeNull()
    expect(readPortfolio({ name: 'A', projects: [5, { name: 7, tags: 'x', stars: -1 }], photo: 'https://evil.test/x.png', color: 'red;}', theme: 'nope', skills: [1, ' a '] }))
      .toMatchObject({ projects: [{ name: '', tags: [], stars: 0 }], photo: '', color: '', theme: 'poster', skills: ['a'] })
  })
  it('splits lists', () => expect(splitList(' a, b\nb,,c ', 2)).toEqual(['a', 'b']))
})
