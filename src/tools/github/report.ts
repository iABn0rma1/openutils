import { hex, lch } from '../design/color.js'
import type { Profile, Repo } from './github'

const DAY = 86_400_000
export interface Check { name: string; points: number; max: number; why: string; tip: string }
export interface Language { name: string; count: number; share: number; color: string }
export interface Year { year: number; repos: Repo[]; stars: number }
export interface Report {
  own: Repo[]; forks: number; stars: number; forked: number
  /** True when the account has more repositories than were read. */
  partial: boolean
  languages: Language[]; years: Year[]; top: Repo[]; checks: Check[]; score: number
  days: { date: string; count: number }[]; kinds: { name: string; count: number }[]
}

/** The colors GitHub uses, so they are the ones people already know. */
const COLORS: Record<string, string> = {
  JavaScript: '#f1e05a', TypeScript: '#3178c6', Python: '#3572a5', Java: '#b07219', C: '#555555', 'C++': '#f34b7d', 'C#': '#178600', Go: '#00add8', Rust: '#dea584', Ruby: '#701516',
  PHP: '#4f5d95', Swift: '#f05138', Kotlin: '#a97bff', Dart: '#00b4ab', Shell: '#89e051', HTML: '#e34c26', CSS: '#663399', SCSS: '#c6538c', Vue: '#41b883', Svelte: '#ff3e00', Lua: '#000080',
  Haskell: '#5e5086', Elixir: '#6e4a7e', Clojure: '#db5855', Scala: '#c22d40', R: '#198ce7', Julia: '#a270ba', Perl: '#0298c3', Zig: '#ec915c', OCaml: '#ef7a08', Dockerfile: '#384d54',
  'Jupyter Notebook': '#da5b0b', 'Vim Script': '#199f4b', 'Emacs Lisp': '#c065db', 'Objective-C': '#438eff', Assembly: '#6e4c13', TeX: '#3d6117', Nix: '#7e7eff', Astro: '#ff5a03', MDX: '#fcb32c',
}
export const OTHER = '#a89c8f'
/** Same hue, light enough to see on dark wood. */
export function languageColor(name: string): string {
  const c = COLORS[name]
  if (!c) return OTHER
  const o = lch(c)
  return o.l >= 0.7 ? c : hex({ ...o, l: 0.7 })
}

const KINDS: Record<string, string> = {
  PushEvent: 'Pushes', PullRequestEvent: 'Pull requests', PullRequestReviewEvent: 'Reviews', PullRequestReviewCommentEvent: 'Review comments', IssuesEvent: 'Issues',
  IssueCommentEvent: 'Comments', CommitCommentEvent: 'Comments', ReleaseEvent: 'Releases', CreateEvent: 'New branches and repositories', ForkEvent: 'Forks', WatchEvent: 'Stars given',
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`
const day = (t: number) => new Date(t).toISOString().slice(0, 10)

export function analyze({ user, repos, events, fetchedAt: now }: Profile): Report {
  const own = repos.filter((r) => !r.fork)
  const stars = own.reduce((n, r) => n + r.stargazers_count, 0)
  const top = [...own].sort((a, b) => b.stargazers_count - a.stargazers_count || b.forks_count - a.forks_count || (b.pushed_at ?? '').localeCompare(a.pushed_at ?? '')).slice(0, 6)

  const counts = new Map<string, number>()
  for (const r of own) if (r.language) counts.set(r.language, (counts.get(r.language) ?? 0) + 1)
  const total = [...counts.values()].reduce((a, b) => a + b, 0)
  const ranked = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  const languages = ranked.slice(0, 5).map(([name, count]) => ({ name, count, share: count / total, color: languageColor(name) }))
  const rest = ranked.slice(5).reduce((n, [, c]) => n + c, 0)
  if (rest) languages.push({ name: 'Other', count: rest, share: rest / total, color: OTHER })

  const yearOf = (s: string) => new Date(s).getUTCFullYear()
  const first = Math.min(yearOf(user.created_at), ...own.map((r) => yearOf(r.created_at)))
  const years: Year[] = Array.from({ length: Math.max(1, yearOf(new Date(now).toISOString()) - first + 1) }, (_, i) => {
    const list = own.filter((r) => yearOf(r.created_at) === first + i)
    return { year: first + i, repos: list, stars: list.reduce((n, r) => n + r.stargazers_count, 0) }
  })

  const checks = score(user, repos, own, stars, now)

  const perDay = new Map<string, number>()
  for (const e of events) perDay.set(e.created_at.slice(0, 10), (perDay.get(e.created_at.slice(0, 10)) ?? 0) + 1)
  const oldest = events.length ? Math.min(...events.map((e) => Date.parse(e.created_at))) : now
  const span = events.length ? Math.min(90, Math.round((Date.parse(day(now)) - Date.parse(day(oldest))) / DAY) + 1) : 0
  const days = Array.from({ length: span }, (_, i) => {
    const date = day(Date.parse(day(now)) - (span - 1 - i) * DAY)
    return { date, count: perDay.get(date) ?? 0 }
  })
  const kinds = new Map<string, number>()
  for (const e of events) kinds.set(KINDS[e.type] ?? 'Other', (kinds.get(KINDS[e.type] ?? 'Other') ?? 0) + 1)

  return {
    own, stars, top, languages, years, checks, days,
    forks: repos.length - own.length, forked: own.reduce((n, r) => n + r.forks_count, 0),
    partial: repos.length < user.public_repos,
    score: Math.round(checks.reduce((n, c) => n + c.points, 0)),
    kinds: [...kinds].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
  }
}

function score(user: Profile['user'], repos: Repo[], own: Repo[], stars: number, now: number): Check[] {
  const share = (test: (r: Repo) => unknown) => (own.length ? own.filter(test).length / own.length : 0)
  const part = (name: string, max: number, s: number, why: string, tip: string): Check => ({ name, max, points: Math.round(max * Math.min(1, s)), why, tip })
  const outOf = (test: (r: Repo) => unknown, what: string) => (own.length ? `${own.filter(test).length} of ${own.length} ${what}` : 'No repositories of their own yet')

  const basics: [boolean, string][] = [
    [!!user.name, 'a name'], [!!user.bio, 'a short bio'], [!!user.blog, 'a link'], [!!(user.location || user.company), 'a place or company'],
  ]
  // Only say it is missing when every repository was read.
  const readme = repos.some((r) => r.name.toLowerCase() === user.login.toLowerCase())
  if (readme || repos.length >= user.public_repos) basics.push([readme, 'a profile README'])
  const missing = basics.filter(([ok]) => !ok).map(([, what]) => what)
  const last = Math.max(0, ...own.map((r) => Date.parse(r.pushed_at ?? '') || 0))
  const quiet = Math.floor((now - last) / DAY)
  const lasting = (r: Repo) => Date.parse(r.pushed_at ?? r.created_at) - Date.parse(r.created_at) > 30 * DAY
  return [
    part('Introduces itself', 15, 1 - missing.length / basics.length, missing.length ? `Missing ${missing.join(', ')}` : 'Says who they are, where, and where to find more', `Add ${missing.join(', ')}.`),
    part('Explains its projects', 15, share((r) => r.description), outOf((r) => r.description, 'have a description'), 'Write one line about each repository. It is the first thing people read.'),
    part('Easy to find', 5, share((r) => r.topics.length), outOf((r) => r.topics.length, 'have topics'), 'Add topics to repositories, so searches can find them.'),
    part('Safe to reuse', 15, share((r) => r.license), outOf((r) => r.license, 'have a license'), 'Add a license. Without one, nobody is allowed to reuse the code.'),
    part('Active now', 20, !last ? 0 : quiet <= 30 ? 1 : quiet <= 90 ? 0.75 : quiet <= 365 ? 0.4 : 0.1, !last ? 'Nothing pushed yet' : quiet < 1 ? 'Last push was today' : `Last push was ${plural(quiet, 'day')} ago`, 'Push something. Full points need a push in the last 30 days.'),
    part('Sticks with things', 15, share(lasting) / 0.6, outOf(lasting, 'were worked on for over a month'), 'Return to an older project. Full points need 60% of them worked on for over a month.'),
    part('Used by others', 15, Math.log10(1 + stars) / 3, `${plural(stars, 'star')} on their own repositories`, 'Share your best project where its users are. Full points come at 1,000 stars.'),
  ]
}

export interface Highlight { title: string; text: string }
const YEAR = 365.25 * DAY
const leader = (repos: Repo[]) => {
  const counts = new Map<string, number>()
  for (const r of repos) if (r.language) counts.set(r.language, (counts.get(r.language) ?? 0) + 1)
  const [first, second] = [...counts].sort((a, b) => b[1] - a[1])
  return first && first[1] >= 2 && first[1] > (second?.[1] ?? 0) ? first[0] : null
}

/** What a friend would point out after reading the rings. Each one is left out when the numbers do not support it. */
export function highlights({ own, years, stars, top }: Report): Highlight[] {
  const out: Highlight[] = []
  const active = years.filter((y) => y.repos.length)
  const busiest = [...active].sort((a, b) => b.repos.length - a.repos.length)[0]
  const tied = active.filter((y) => y.repos.length === busiest.repos.length).length > 1
  if (active.length > 1 && busiest.repos.length > 2) out.push({ title: `${busiest.year} was the big year`, text: `${plural(busiest.repos.length, 'new repository', 'new repositories')}, ${tied ? 'not beaten in' : 'more than in'} any other year.` })

  const life = (r: Repo) => Date.parse(r.pushed_at ?? r.created_at) - Date.parse(r.created_at)
  const oldest = [...own].sort((a, b) => life(b) - life(a))[0]
  if (oldest && life(oldest) >= 2 * YEAR) out.push({ title: `${oldest.name} is the long one`, text: `Started in ${oldest.created_at.slice(0, 4)}, with pushes for more than ${plural(Math.floor(life(oldest) / YEAR), 'year')} after that.` })

  // The first and the second half of the active years, so one odd project does not decide it.
  const half = Math.floor(active.length / 2)
  const before = leader(active.slice(0, half).flatMap((y) => y.repos))
  const after = leader(active.slice(-half || active.length).flatMap((y) => y.repos))
  if (half && before && after && before !== after) out.push({ title: `From ${before} to ${after}`, text: `Early projects were mostly ${before}. Recent ones are mostly ${after}.` })

  if (top[0] && stars >= 20) {
    const share = Math.round((top[0].stargazers_count / stars) * 100)
    out.push(share >= 40 && own.length > 1
      ? { title: `${top[0].name} leads the way`, text: `It holds ${share}% of all the stars on this account.` }
      : { title: 'More than one hit', text: own.length > 1 ? `The best-known project holds only ${share}% of the stars. The rest are spread out.` : `${plural(stars, 'star')} from a single project.` })
  }

  const gap = active.slice(1).map((y, i) => ({ back: y.year, quiet: y.year - active[i].year - 1 })).sort((a, b) => b.quiet - a.quiet)[0]
  if (gap?.quiet >= 1) out.push({ title: `Back in ${gap.back}`, text: `New projects again after ${gap.quiet === 1 ? 'a year' : `${gap.quiet} years`} without one.` })
  return out.slice(0, 4)
}

/** The changes worth the most points. */
export const advice = (checks: Check[]) => checks.filter((c) => c.points < c.max).sort((a, b) => b.max - b.points - (a.max - a.points)).slice(0, 3)
