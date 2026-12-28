import { parseColor } from '../design/color'
import type { Profile } from '../github/github'

export type ThemeId = 'poster' | 'journal' | 'console' | 'index'
export interface Project { name: string; about: string; url: string; tags: string[]; stars: number }
export interface Job { title: string; place: string; when: string; about: string }
export interface Link { label: string; url: string }
export interface Portfolio {
  name: string; role: string; place: string; about: string; email: string
  /** A picture inside the page itself, so the finished site loads nothing from elsewhere. */
  photo: string
  links: Link[]; projects: Project[]; skills: string[]; jobs: Job[]
  theme: ThemeId
  /** Empty for the theme's own colour. */
  color: string
  credit: boolean
}

export const MAX = { projects: 24, jobs: 20, links: 10, skills: 40, tags: 6 }
const PHOTO = /^data:image\/(png|jpeg|webp);base64,[a-z\d+/=]+$/i

export const blankProject = (): Project => ({ name: '', about: '', url: '', tags: [], stars: 0 })
export const blankJob = (): Job => ({ title: '', place: '', when: '', about: '' })

/** Only ordinary web and mail links. Anything else, such as javascript:, comes back empty. */
export function safeUrl(input: string): string {
  const s = input.trim()
  if (!s) return ''
  const full = /^[a-z][a-z\d+.-]*:(?!\d)/i.test(s) ? s : /^[^\s@/]+@[^\s@/]+$/.test(s) ? `mailto:${s}` : `https://${s.replace(/^\/+/, '')}`
  if (!URL.canParse(full)) return ''
  const u = new URL(full)
  return u.protocol === 'mailto:' || ((u.protocol === 'https:' || u.protocol === 'http:') && u.hostname.includes('.')) ? u.href : ''
}

export const splitList = (s: string, max: number) => [...new Set(s.split(/[,\n]/).map((x) => x.trim().slice(0, 40)).filter(Boolean))].slice(0, max)

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b-\u001f]/g, '').slice(0, max) : '')
const list = (v: unknown, max: number): any[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object').slice(0, max) : [])
const strings = (v: unknown, max: number) => (Array.isArray(v) ? v.map((x) => str(x, 40).trim()).filter(Boolean).slice(0, max) : [])

/** Reads a portfolio from storage, a file or a link, and drops whatever does not belong in one. */
export function readPortfolio(raw: unknown): Portfolio | null {
  const r = raw as Record<string, unknown> | null
  if (!r || typeof r !== 'object' || typeof r.name !== 'string' || !Array.isArray(r.projects)) return null
  const color = typeof r.color === 'string' && r.color ? parseColor(r.color) : null
  return {
    name: str(r.name, 80), role: str(r.role, 120), place: str(r.place, 80), about: str(r.about, 3000), email: str(r.email, 120),
    photo: typeof r.photo === 'string' && r.photo.length < 2_000_000 && PHOTO.test(r.photo) ? r.photo : '',
    links: list(r.links, MAX.links).map((l) => ({ label: str(l.label, 40), url: str(l.url, 500) })),
    projects: list(r.projects, MAX.projects).map((p) => ({ name: str(p.name, 80), about: str(p.about, 600), url: str(p.url, 500), tags: strings(p.tags, MAX.tags), stars: Number.isSafeInteger(p.stars) && p.stars > 0 ? p.stars : 0 })),
    skills: strings(r.skills, MAX.skills),
    jobs: list(r.jobs, MAX.jobs).map((j) => ({ title: str(j.title, 100), place: str(j.place, 100), when: str(j.when, 60), about: str(j.about, 1000) })),
    theme: (['poster', 'journal', 'console', 'index'] as const).find((t) => t === r.theme) ?? 'poster',
    color: color && 'hex' in color ? color.hex : '',
    credit: r.credit === true,
  }
}

const distinct = (list: string[]) => list.filter((s, i) => list.findIndex((x) => x.toLowerCase() === s.toLowerCase()) === i)
/** GitHub shows codes such as :zap: as emoji. Anywhere else they are noise. */
const plain = (s: string | null) => (s ?? '').replace(/(^|\s):[a-z][a-z\d_+-]*:(?=\s|$)/g, '$1').replace(/ {2,}/g, ' ').trim()
const words = (s: string) => s.replace(/[-_]+/g, ' ').trim()

/**
 * Turns a GitHub account into a first draft. It uses only what the account says, so there is no role and
 * no job history until someone types them. The chosen look is kept.
 */
export function fromGitHub({ user, repos }: Profile, photo: string, keep: Pick<Portfolio, 'theme' | 'color' | 'credit'>): Portfolio {
  // Repositories named after the account hold its GitHub profile page, not a project.
  const own = repos.filter((r) => !r.fork && !r.archived && ![user.login, `${user.login}.github.io`, '.github'].some((n) => n.toLowerCase() === r.name.toLowerCase()))
  const rank = (r: (typeof own)[number]) => Math.log2(1 + r.stargazers_count) * 3 + (r.description ? 4 : 0) + (r.homepage ? 1.5 : 0) + Date.parse(r.pushed_at ?? r.created_at) / 31_536e6
  const best = [...own].sort((a, b) => rank(b) - rank(a)).slice(0, 6)
  const languages = new Map<string, number>()
  for (const r of own) if (r.language) languages.set(r.language, (languages.get(r.language) ?? 0) + 1)
  const topics = new Map<string, number>()
  for (const r of own) for (const t of r.topics) topics.set(t, (topics.get(t) ?? 0) + 1)
  const top = (m: Map<string, number>, least: number, n: number) => [...m].filter(([, c]) => c >= least).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k]) => k)
  const skills = [...top(languages, 1, 8), ...top(topics, 2, 6).map(words)]
  const blog = safeUrl(user.blog ?? '')
  return {
    name: user.name || user.login, role: '', place: user.location ?? '', about: plain(user.bio), photo,
    email: blog.startsWith('mailto:') ? blog.slice(7) : '',
    links: [{ label: 'GitHub', url: `https://github.com/${user.login}` }, ...(blog.startsWith('http') ? [{ label: 'Website', url: blog }] : [])],
    projects: best.map((r) => ({
      name: r.name, about: plain(r.description), url: safeUrl(r.homepage ?? '') || `https://github.com/${user.login}/${r.name}`,
      tags: distinct([r.language ?? '', ...r.topics.map(words)].filter(Boolean)).slice(0, 4), stars: r.stargazers_count,
    })),
    skills: distinct(skills), jobs: [],
    theme: keep.theme, color: keep.color, credit: keep.credit,
  }
}
