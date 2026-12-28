import type { Profile, Repo } from './github'

/** A made-up account, so the page has something to show before anyone types a name. */
const NOW = Date.UTC(2026, 11, 20, 15)
const NAMES = 'tide-table,seed-swap,paper-maps,slow-radio,kelp,lantern,field-notes,moth,harbour,two-kettles,birdsong,low-battery,atlas-of-rain,postbox,tinderbox,quiet-hours,rook,salt,compass-rose,night-bus,ferry,wick,hedgerow,small-talk,barnacle,ink-well,loose-change,long-shadow,cartwheel,magpie,peat,open-water,thimble,ledger,drift,saltmarsh,snowglobe,orchard,pocket-sundial,weathervane,skerry,lockkeeper,gull,sandbar'.split(',')
const LANGS = ['JavaScript', 'JavaScript', 'JavaScript', 'TypeScript', 'TypeScript', 'TypeScript', 'TypeScript', 'Go', 'Go', 'Rust', 'Python', 'Shell']
const PER_YEAR = [1, 3, 6, 4, 2, 7, 5, 3, 6, 4, 3]

function make(): Profile {
  let s = 77
  const random = () => (s = (s * 16807) % 2147483647) / 2147483647
  let n = 0
  const repos: Repo[] = PER_YEAR.flatMap((count, y) =>
    Array.from({ length: count }, () => {
      const i = n++
      const created = Date.UTC(2016 + y, Math.floor(random() * 11), 1 + Math.floor(random() * 27))
      const stars = i % 9 === 4 ? Math.round(300 + random() * 2600) : Math.round(random() ** 3 * 90)
      const name = NAMES[i]
      return {
        id: i, name, html_url: '', description: random() > 0.2 ? `${name.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase())}, a small tool for the coast` : null, fork: false, archived: false,
        created_at: new Date(created).toISOString(), pushed_at: new Date(Math.min(NOW - 2 * 86_400_000, created + random() * 900 * 86_400_000)).toISOString(), homepage: null, has_pages: false,
        stargazers_count: stars, forks_count: Math.round(stars / 9), language: LANGS[Math.floor(Math.min(0.999, (random() + y / 10) / 2) * LANGS.length)], topics: random() > 0.5 ? ['sea'] : [], license: random() > 0.35 ? { spdx_id: 'MIT' } : null,
      }
    }),
  )
  const types = ['PushEvent', 'PushEvent', 'PushEvent', 'PullRequestEvent', 'IssueCommentEvent', 'IssuesEvent', 'ReleaseEvent']
  const events = Array.from({ length: 130 }, () => ({ type: types[Math.floor(random() * 7)], created_at: new Date(NOW - random() ** 1.3 * 41 * 86_400_000).toISOString(), repo: { name: '' } }))
  return {
    user: { login: 'example', name: 'Wren Halloran', type: 'User', avatar_url: '', html_url: '', bio: 'Makes small tools for people who live near the sea.', company: null, location: 'A made-up harbour', blog: 'example.com', public_repos: repos.length, followers: 1284, created_at: '2016-03-02T10:00:00Z' },
    repos, events, fetchedAt: NOW,
  }
}
export const EXAMPLE = make()
