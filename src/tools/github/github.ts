export interface User {
  login: string; name: string | null; type: string; avatar_url: string; html_url: string; bio: string | null; company: string | null
  location: string | null; blog: string | null; public_repos: number; followers: number; created_at: string
}
export interface Repo {
  id: number; name: string; html_url: string; description: string | null; fork: boolean; archived: boolean; created_at: string; pushed_at: string | null
  homepage: string | null; has_pages: boolean; stargazers_count: number; forks_count: number; language: string | null; topics: string[]; license: { spdx_id: string | null } | null
}
export interface Activity { type: string; created_at: string; repo: { name: string } }
export interface Profile { user: User; repos: Repo[]; events: Activity[]; fetchedAt: number }

export class GitHubError extends Error {}
const API = 'https://api.github.com'
/** GitHub allows 60 requests an hour without signing in, so one report uses at most 8. */
const REPO_PAGES = 3

/** Accepts a name, @name or a profile address. */
export function readName(input: string): string | null {
  const s = input.trim().replace(/^(https?:\/\/)?(www\.)?github\.com\//i, '').replace(/^@/, '').replace(/[/?#].*$/, '')
  return /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i.test(s) ? s : null
}

const pick = <T extends object, K extends keyof T>(o: T, keys: readonly K[]) => Object.fromEntries(keys.map((k) => [k, o[k]])) as Pick<T, K>
const REPO_KEYS = ['id', 'name', 'html_url', 'description', 'fork', 'archived', 'created_at', 'pushed_at', 'homepage', 'has_pages', 'stargazers_count', 'forks_count', 'language', 'topics', 'license'] as const
const USER_KEYS = ['login', 'name', 'type', 'avatar_url', 'html_url', 'bio', 'company', 'location', 'blog', 'public_repos', 'followers', 'created_at'] as const

export async function fetchProfile(name: string, now: () => number, get: typeof fetch = fetch, signal?: AbortSignal, withEvents = true): Promise<Profile> {
  const ask = async (path: string): Promise<{ data: any; more: boolean }> => {
    let r: Response
    try {
      r = await get(API + path, { signal, headers: { Accept: 'application/vnd.github+json' } })
    } catch (e) {
      if (signal?.aborted) throw e
      throw new GitHubError('GitHub could not be reached. Check your connection, or whether a blocker is stopping api.github.com.')
    }
    if (r.status === 404) throw new GitHubError(`There is no GitHub account called ${name}. Check the spelling.`)
    if (r.status === 429 || (r.status === 403 && (r.headers.get('x-ratelimit-remaining') === '0' || r.headers.has('retry-after')))) {
      const wait = r.headers.has('retry-after') ? Number(r.headers.get('retry-after')) * 1000 : Number(r.headers.get('x-ratelimit-reset')) * 1000 - now()
      const minutes = Math.max(1, Math.ceil(wait / 60_000)) || 60
      throw new GitHubError(`GitHub limits how often one network can ask without signing in. Try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`)
    }
    if (!r.ok) throw new GitHubError(`GitHub answered with an error (${r.status}). Try again in a moment.`)
    return { data: await r.json(), more: /rel="next"/.test(r.headers.get('link') ?? '') }
  }
  const all = async (path: string, pages: number) => {
    const out: any[] = []
    for (let page = 1; page <= pages; page++) {
      const { data, more } = await ask(`${path}&page=${page}`)
      out.push(...data)
      if (!more) break
    }
    return out
  }

  const user = (await ask(`/users/${name}`)).data as User
  const [recent, best, events] = await Promise.all([
    all(`/users/${name}/repos?type=owner&sort=pushed&per_page=100`, REPO_PAGES),
    // Large accounts do not fit in the pages above, so make sure their best-known work is there.
    user.public_repos > REPO_PAGES * 100 ? ask(`/search/repositories?q=user:${name}&sort=stars&per_page=100`).then((r) => r.data.items as Repo[], () => []) : [],
    withEvents ? all(`/users/${name}/events/public?per_page=100`, 3).catch(() => []) : [],
  ])
  if (signal?.aborted) throw new DOMException('Stopped', 'AbortError')
  const repos = [...new Map([...recent, ...best].map((r: Repo) => [r.id, r])).values()]
  return {
    user: pick(user, USER_KEYS),
    repos: repos.map((r) => ({ ...pick(r, REPO_KEYS), topics: r.topics ?? [], license: r.license ? { spdx_id: r.license.spdx_id } : null })),
    events: events.map((e) => ({ type: e.type, created_at: e.created_at, repo: { name: e.repo?.name ?? '' } })),
    fetchedAt: now(),
  }
}
