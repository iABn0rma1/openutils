export const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const
export type Method = (typeof METHODS)[number]
export interface Pair {
  name: string
  value: string
  on: boolean
}
export interface Draft {
  method: Method
  url: string
  params: Pair[]
  headers: Pair[]
  body: string
}

export class RequestError extends Error {}

const used = (pairs: Pair[]) => pairs.filter((p) => p.on && p.name.trim())
export const hasBody = (d: Draft) => d.method !== 'GET' && d.body.trim() !== ''
const LOCAL = /^(localhost|127(\.\d+){3}|\[::1\]|.+\.localhost)$/

export function buildUrl(d: Pick<Draft, 'url' | 'params'>): URL {
  let raw = d.url.trim()
  if (!raw) throw new RequestError('Enter a URL to send the request to.')
  if (!/^[a-z][a-z\d+.-]*:\/\//i.test(raw)) raw = `${/^(localhost|127\.|\[::1\])/.test(raw) ? 'http' : 'https'}://${raw}`
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    throw new RequestError('That is not a valid URL. Check for spaces or missing parts.')
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new RequestError('Only http and https addresses work here.')
  if (url.username || url.password) throw new RequestError('Browsers do not allow a username or password in the URL. Send an Authorization header instead.')
  // Added as text so that parameters already in the URL keep their exact spelling.
  const extra = used(d.params).map((p) => `${encodeURIComponent(p.name.trim())}=${encodeURIComponent(p.value)}`).join('&')
  if (extra) url.search = url.search ? `${url.search}&${extra}` : extra
  return url
}

/** Headers that browsers set themselves and refuse to send for a page. */
const BLOCKED = /^(accept-charset|accept-encoding|access-control-request-.*|connection|content-length|cookie2?|date|dnt|expect|host|keep-alive|origin|permissions-policy|referer|te|trailer|transfer-encoding|upgrade|via|proxy-.*|sec-.*)$/i

export const blockedHeaders = (d: Draft) => used(d.headers).map((h) => h.name.trim()).filter((n) => BLOCKED.test(n))

export function buildHeaders(d: Draft): [string, string][] {
  const out = used(d.headers).map((h): [string, string] => [h.name.trim(), h.value.trim()])
  for (const [n, v] of out) {
    if (!/^[!#$%&'*+.^_`|~\w-]+$/.test(n)) throw new RequestError(`"${n}" is not a valid header name. Use letters, digits and hyphens.`)
    if (/[^\t\x20-\x7e\x80-\xff]/.test(v)) throw new RequestError(`The value of ${n} contains a character that headers cannot carry.`)
  }
  if (hasBody(d) && !out.some(([n]) => n.toLowerCase() === 'content-type')) out.push(['Content-Type', looksJson(d.body) ? 'application/json' : 'text/plain'])
  return out
}

export function looksJson(s: string): boolean {
  try {
    JSON.parse(s)
    return true
  } catch {
    return /^\s*[[{]/.test(s)
  }
}

/** Reasons the browser will refuse the request before it leaves. */
export function blocker(url: URL, page: { protocol: string }): string | null {
  if (page.protocol === 'https:' && url.protocol === 'http:' && !LOCAL.test(url.hostname))
    return 'This page uses https, so your browser blocks requests to plain http addresses. Use https if the API supports it, or copy the request as cURL.'
  return null
}

const sh = (s: string) => `'${s.replaceAll("'", `'\\''`)}'`

export function toCurl(d: Draft): string {
  const url = buildUrl(d)
  const lines = [`curl${d.method === 'GET' ? '' : ` -X ${d.method}`} ${sh(url.href)}`]
  // "Name;" is how curl sends a header with an empty value.
  for (const [n, v] of buildHeaders(d)) lines.push(`-H ${sh(v ? `${n}: ${v}` : `${n};`)}`)
  if (hasBody(d)) lines.push(`--data-raw ${sh(d.body)}`)
  return lines.join(' \\\n  ')
}

const SECRET = /auth|token|secret|passw|cookie|credential|session|signature|\bsig\b|(^|[-_])key|apikey/i
const strip = (p: Pair): Pair => (SECRET.test(p.name) ? { ...p, value: '' } : p)

/** A copy that is safe to keep in history: likely secrets are left out. */
export function forHistory(d: Draft): Draft {
  let url = d.url
  const q = url.indexOf('?')
  if (q >= 0)
    url = url.slice(0, q + 1) + url.slice(q + 1).replace(/([^&=#]+)=([^&#]*)/g, (m, name: string) => (SECRET.test(name) ? `${name}=` : m))
  return {
    ...d, url: url.replace(/^([a-z][a-z\d+.-]*:\/\/)[^/@]*@/i, '$1'), params: d.params.map(strip), headers: d.headers.map(strip),
    body: SECRET.test(d.body) || d.body.length > 20_000 ? '' : d.body,
  }
}

export interface Entry {
  id: number
  draft: Draft
  status: number | null
}

const isPair = (p: any): p is Pair => typeof p?.name === 'string' && typeof p.value === 'string' && typeof p.on === 'boolean'
export function readHistory(raw: string | null): Entry[] {
  try {
    const data = JSON.parse(raw ?? '[]')
    if (!Array.isArray(data)) return []
    return data.filter((e) => typeof e?.id === 'number' && METHODS.includes(e.draft?.method) && typeof e.draft.url === 'string' && typeof e.draft.body === 'string' && [e.draft.params, e.draft.headers].every((l) => Array.isArray(l) && l.every(isPair)))
  } catch {
    return []
  }
}
