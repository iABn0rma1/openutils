// Draws the profile picture for GitHub READMEs: /card/NAME.svg. The only code of ours that runs on a server.
import { fetchProfile, readName } from '../src/tools/github/github.js'
import { analyze } from '../src/tools/github/report.js'
import { draw, isLook, sayOnCard, snap, unpack, type Look, type Snap, type Theme } from '../src/tools/github/widget.js'

const HOUR = 3_600_000
const known = new Map<string, { snap: Snap; at: number }>()
/** Names GitHub does not know, and when that was. */
const unknown = new Map<string, number>()
let pausedUntil = 0

const trim = (m: Map<string, unknown>) => m.size > 500 && m.delete(m.keys().next().value!)

/** Fresh numbers, or null when GitHub will not answer now. */
async function read(name: string, get: typeof fetch, now: () => number): Promise<Snap | 'nobody' | null> {
  const key = name.toLowerCase()
  const had = known.get(key)
  if (had && now() - had.at < 6 * HOUR) return had.snap
  if (now() - (unknown.get(key) ?? -Infinity) < HOUR) return 'nobody'
  if (now() < pausedUntil) return null
  let missing = false
  const token = process.env.GITHUB_TOKEN
  const ask = (async (url: string, init?: RequestInit) => {
    // The picture does not show recent activity, so it does not ask for it.
    if (url.includes('/events/')) return new Response('[]')
    const r = await get(url, { ...init, headers: { ...init?.headers, 'User-Agent': 'openutils', ...(token && { Authorization: `Bearer ${token}` }) } })
    if (r.status === 404 && url.endsWith(`/users/${name}`)) missing = true
    if (r.status === 403 || r.status === 429) pausedUntil = now() + 5 * 60_000
    return r
  }) as typeof fetch
  try {
    const p = await fetchProfile(name, now, ask, AbortSignal.timeout(8000))
    const s = snap(p.user, analyze(p), p.fetchedAt)
    known.set(key, { snap: s, at: now() })
    trim(known)
    return s
  } catch {
    if (!missing) return null
    unknown.set(key, now())
    trim(unknown)
    return 'nobody'
  }
}

export async function card(url: URL, get: typeof fetch, now: () => number): Promise<Response> {
  const q = url.searchParams
  const theme: Theme = q.get('theme') === 'light' ? 'light' : 'dark'
  const wanted = q.get('look')
  const look: Look = isLook(wanted) ? wanted : 'card'
  const options = { look, theme, score: q.get('score') === '1', still: q.get('still') === '1' }
  // GitHub shows a broken picture for anything but a 200, so every answer is a picture.
  const send = (svg: string, seconds: number) => new Response(svg, {
    headers: {
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'",
      'Cache-Control': `public, max-age=${Math.min(seconds, 4 * 3600)}`,
      'Vercel-CDN-Cache-Control': `max-age=${seconds}${seconds > 3600 ? ', stale-while-revalidate=604800' : ''}`,
    },
  })
  const given = q.get('user') ?? ''
  const name = readName(given)
  if (!name || name !== given) return send(sayOnCard('That is not a GitHub username', 'Check the address of this picture.', theme), 3600)

  const live = await read(name, get, now)
  if (live === 'nobody') return send(sayOnCard(`No account called ${name}`, 'GitHub does not know this username.', theme), 3600)
  if (live) return send(draw(live, options), 86_400)
  const older = known.get(name.toLowerCase())?.snap ?? unpack(name, q.get('name') || name, q.get('s') ?? '')
  if (older) return send(draw(older, { ...options, dated: true }), 1800)
  return send(sayOnCard('Still growing', 'GitHub is busy. This picture will try again soon.', theme), 300)
}

export const GET = (request: Request) => card(new URL(request.url), fetch, Date.now)
