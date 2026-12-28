// The mock engine. This exact file runs in the page and inside exported servers,
// so it is plain JavaScript with no imports.

const FIRST = 'Amara Jonas Priya Lucía Tom Mei Sofia Noah Aisha Erik Zoë Mateo Hana Kofi Ines Ravi Clara Yusuf Nora Leo'.split(' ')
const LAST = 'Obi Weber Nair Torres Hughes Tanaka Rossi Tremblay Khan Lind Park Silva Sato Mensah Costa Mehta Novak Demir Berg Moreau'.split(' ')
const CITIES = 'Lagos Berlin Kochi Madrid Leeds Osaka Turin Montréal Lahore Malmö Seoul Porto Accra Pune Prague Izmir Oslo Lyon'.split(' ')
const COUNTRIES = 'Nigeria|Germany|India|Spain|United Kingdom|Japan|Italy|Canada|Pakistan|Sweden|South Korea|Portugal|Ghana|Czechia|Türkiye|Norway|France'.split('|')
const COMPANIES = 'Northwind Goods|Lark & Pine|Harbour Supply|Fernhill Studio|Copperline|Bluebird Freight|Oakmoor Labs|Tidewater Books|Juniper Works|Stonebridge Foods'.split('|')
const PRODUCTS = 'Desk lamp|Ceramic mug|Canvas tote|Fountain pen|Wool blanket|Travel backpack|Wall calendar|Pour-over dripper|Oak shelf|Pocket notebook|Bike bell|Enamel kettle'.split('|')
const WORDS = 'amber river cedar signal harbour lantern meadow copper drift ember fable granite hollow island juniper kestrel linen maple north orchard pebble quill ridge silver thistle umber velvet willow'.split(' ')
const DAY = 86400000

/** A repeatable random number source: the same text always gives the same numbers. */
export function seeded(text) {
  let h = 1779033703
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 3432918353)
    h = (h << 13) | (h >>> 19)
  }
  return () => {
    h = (h + 0x6d2b79f5) | 0
    let t = Math.imul(h ^ (h >>> 15), 1 | h)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const pick = (r, list) => list[Math.floor(r() * list.length)]
const range = (arg, min, max) => {
  const m = /^\s*(-?\d+(?:\.\d+)?)\s*(?:-|to)\s*(-?\d+(?:\.\d+)?)\s*$/.exec(arg || '')
  return m && Number(m[1]) <= Number(m[2]) ? [Number(m[1]), Number(m[2])] : [min, max]
}
const words = (r, n) => Array.from({ length: n }, () => pick(r, WORDS))
const sentence = (r) => {
  const s = words(r, 5 + Math.floor(r() * 6)).join(' ')
  return s[0].toUpperCase() + s.slice(1) + '.'
}
const plain = (s) => s.normalize('NFD').replace(/[^a-z]/gi, '').toLowerCase()
const when = (r, arg, now) => new Date(now + (arg === 'future' ? 1 : -1) * r() * (arg === 'future' ? 90 : 365) * DAY).toISOString()

/** Every kind of value. `who` is one person per record, so a name and its email agree. */
export const MAKERS = {
  fullName: (r, arg, x) => `${x.who.first} ${x.who.last}`,
  firstName: (r, arg, x) => x.who.first,
  lastName: (r, arg, x) => x.who.last,
  email: (r, arg, x) => `${plain(x.who.first)}.${plain(x.who.last)}@example.com`,
  phone: (r) => `+1 555 01${String(Math.floor(r() * 100)).padStart(2, '0')}`,
  company: (r) => pick(r, COMPANIES),
  product: (r) => pick(r, PRODUCTS),
  street: (r) => `${1 + Math.floor(r() * 180)} ${pick(r, LAST)} Street`,
  city: (r) => pick(r, CITIES),
  country: (r) => pick(r, COUNTRIES),
  word: (r) => pick(r, WORDS),
  sentence: (r) => sentence(r),
  paragraph: (r) => Array.from({ length: 4 }, () => sentence(r)).join(' '),
  integer: (r, arg) => {
    const [a, b] = range(arg, 1, 100)
    return Math.floor(a + r() * (b - a + 1))
  },
  price: (r, arg) => {
    const [a, b] = range(arg, 5, 200)
    return Math.round((a + r() * (b - a)) * 100) / 100
  },
  boolean: (r) => r() < 0.5,
  date: (r, arg, x) => when(r, arg, x.now).slice(0, 10),
  datetime: (r, arg, x) => when(r, arg, x.now),
  uuid: (r) => 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => (c === 'x' ? Math.floor(r() * 16) : 8 + Math.floor(r() * 4)).toString(16)),
  url: (r) => `https://example.com/${words(r, 2).join('-')}`,
  image: (r) => `https://picsum.photos/seed/${pick(r, WORDS)}${Math.floor(r() * 100)}/640/480`,
  choice: (r, arg) => pick(r, (arg || '').split(',').map((s) => s.trim())),
  fixed: (r, arg) => {
    try {
      return JSON.parse(arg)
    } catch {
      return arg
    }
  },
}

const get = (o, path) => path.split('.').reduce((v, k) => (v !== null && typeof v === 'object' && Object.hasOwn(v, k) ? v[k] : undefined), o)
const put = (o, path, value) => {
  const keys = path.split('.')
  const last = keys.pop()
  for (const k of keys) o = Object.hasOwn(o, k) && o[k] && typeof o[k] === 'object' ? o[k] : (o[k] = {})
  o[last] = value
}

/** The id of a generated record. "ord_7" counts on as ord_8, ord_9. */
function idAt(resource, i) {
  const f = resource.fields.find((x) => x.name === 'id')
  const own = get(resource.example || {}, 'id')
  if (f?.type === 'uuid') return i === 0 && own !== undefined ? own : MAKERS.uuid(seeded(`${resource.name}/id/${i}`))
  const m = /^(.*?)(\d{1,15})$/.exec(String(own ?? f?.arg ?? 1)) || [0, '', '1']
  const n = String(Number(m[2]) + i)
  return m[1] || typeof own === 'string' ? m[1] + n.padStart(m[2].length, '0') : Number(n)
}

/** Record number `i` of a resource. The first one is the example it was made from. */
export function record(config, resource, i, now) {
  const out = {}
  const r0 = seeded(`${resource.name}/${i}`)
  const x = { now, who: { first: pick(r0, FIRST), last: pick(r0, LAST) } }
  for (const f of resource.fields) {
    const own = i === 0 ? get(resource.example || {}, f.name) : undefined
    let v
    if (f.name === 'id') v = idAt(resource, i)
    else if (own !== undefined) v = own
    else if (f.type === 'ref') {
      const to = config.resources.find((q) => q.name === f.arg)
      v = to && to.count ? idAt(to, Math.floor(seeded(`${resource.name}/${i}/${f.name}`)() * to.count)) : null
    } else v = (MAKERS[f.type] || MAKERS.word)(seeded(`${resource.name}/${i}/${f.name}`), f.arg, x)
    put(out, f.name, v)
  }
  return out
}

/** Fills {{placeholders}} in a response. Alone in a string, one keeps its own type. */
export function fill(value, scope) {
  if (Array.isArray(value)) return value.map((v) => fill(v, scope))
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fill(v, scope)]))
  if (typeof value !== 'string') return value
  const look = (raw) => {
    const name = raw.trim()
    const [, kind, arg] = /^(\w+)(?::(.*))?$/.exec(name) || []
    if (kind === 'now') return new Date(scope.time).toISOString()
    if (kind && Object.hasOwn(MAKERS, kind)) return MAKERS[kind](scope.random, arg, scope)
    const found = /^(params|query|body)\./.test(name) ? get(scope, name) : undefined
    return found === undefined ? null : found
  }
  const whole = /^\{\{([^{}]+)\}\}$/.exec(value)
  if (whole) return look(whole[1])
  return value.replace(/\{\{([^{}]+)\}\}/g, (_, n) => {
    const v = look(n)
    return v === null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v)
  })
}

const segments = (path) => path.split('/').filter(Boolean)
const REASONS = { 400: 'Bad request', 401: 'Not signed in', 403: 'Not allowed', 404: 'Not found', 405: 'Method not allowed', 409: 'Conflict', 422: 'Invalid data', 429: 'Too many requests', 500: 'Server error', 502: 'Bad gateway', 503: 'Service unavailable', 504: 'Gateway timeout' }
export const reason = (status) => REASONS[status] || (status >= 500 ? 'Server error' : 'Request failed')

/** Creates a mock API that remembers changes until it is reset. */
export function createMock(config, options = {}) {
  const chance = options.random || Math.random
  const now = Math.floor((options.now ?? Date.now()) / DAY) * DAY
  let store = new Map()
  let serial = 0

  const rows = (name) => {
    if (!store.has(name)) {
      const r = config.resources.find((x) => x.name === name)
      store.set(name, r ? Array.from({ length: r.count }, (_, i) => record(config, r, i, now)) : [])
    }
    return store.get(name)
  }
  const nextId = (name) => {
    const r = config.resources.find((x) => x.name === name)
    const list = rows(name)
    if (r?.fields.find((f) => f.name === 'id')?.type === 'uuid') return MAKERS.uuid(seeded(`${name}/new/${++serial}`))
    let i = list.length
    while (list.some((x) => String(x.id) === String(idAt(r, i)))) i++
    // Deleted ids are not handed out again.
    handed.set(name, Math.max(handed.get(name) ?? 0, i))
    i = handed.get(name)
    handed.set(name, i + 1)
    return idAt(r, i)
  }
  let handed = new Map()

  function list(name, query) {
    let out = rows(name)
    for (const [k, v] of Object.entries(query)) {
      if (k === 'q') out = out.filter((x) => JSON.stringify(Object.values(x)).toLowerCase().includes(v.toLowerCase()))
      else if (!['page', 'limit', 'sort'].includes(k) && rows(name).some((x) => get(x, k) !== undefined)) out = out.filter((x) => String(get(x, k)) === v)
    }
    if (query.sort) {
      const down = query.sort[0] === '-'
      const key = down ? query.sort.slice(1) : query.sort
      out = out.toSorted((a, b) => {
        const [x, y] = [get(a, key), get(b, key)]
        const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x ?? '').localeCompare(String(y ?? ''))
        return down ? -c : c
      })
    }
    const total = out.length
    const whole = (v) => (/^[1-9]\d{0,8}$/.test(v ?? '') ? Number(v) : 0)
    const page = whole(query.page) || 1
    const limit = whole(query.limit) || (query.page ? 20 : 0)
    if (limit) out = out.slice((page - 1) * limit, page * limit)
    return { out, total, page, limit: limit || total }
  }

  function act(e, params, query, body) {
    const say = (status, message) => ({ status, body: { error: message } })
    const data = rows(e.resource)
    const at = data.findIndex((x) => String(x.id) === params.id)
    const isObject = body !== null && typeof body === 'object' && !Array.isArray(body)
    if (e.action === 'list') {
      const { out, total, page, limit } = list(e.resource, query)
      const wrap = config.resources.find((r) => r.name === e.resource)?.envelope
      return { status: e.status, headers: { 'X-Total-Count': String(total) }, body: wrap ? { data: out, page, limit, total } : out }
    }
    if (e.action === 'create') {
      if (!isObject) return say(400, 'Send a JSON object in the request body.')
      const made = { ...body, id: nextId(e.resource) }
      const item = { id: made.id, ...made }
      data.push(item)
      return { status: e.status, headers: { Location: `${e.path.replace(/\/$/, '')}/${encodeURIComponent(item.id)}` }, body: item }
    }
    if (at < 0) return say(404, `There is no record with id ${params.id}.`)
    if (e.action === 'read') return { status: e.status, body: data[at] }
    if (e.action === 'remove') {
      const [gone] = data.splice(at, 1)
      return { status: e.status, body: gone }
    }
    if (!isObject) return say(400, 'Send a JSON object in the request body.')
    const { id } = data[at]
    data[at] = e.action === 'replace' ? { id, ...body, id: id } : { ...data[at], ...body, id }
    return { status: e.status, body: data[at] }
  }

  function match(method, pathname) {
    const want = segments(pathname).map(decodeURIComponent)
    let best = null
    const allow = new Set()
    for (const e of config.endpoints) {
      const have = segments(e.path)
      if (have.length !== want.length) continue
      const params = {}
      let score = ''
      const ok = have.every((s, i) => {
        const p = /^(?::([\w-]+)|\{([\w-]+)\})$/.exec(s)
        // Fixed parts beat parameters, reading from the left.
        score += p ? '0' : '1'
        if (p) params[p[1] || p[2]] = want[i]
        return p || s === want[i]
      })
      if (!ok) continue
      allow.add(e.method)
      if (e.method === method && (!best || score > best.score)) best = { e, params, score }
    }
    return { best, allow: [...allow] }
  }

  return {
    reset() {
      store = new Map()
      handed = new Map()
    },
    /** Answers one request. `body` is the raw text of the request. */
    handle({ method, url, body }) {
      const done = (status, content, extra = {}) => {
        const empty = content === undefined || status === 204 || status === 304
        return {
          status, delay: extra.delay || 0, endpoint: extra.endpoint ?? null,
          headers: { ...(empty ? {} : { 'Content-Type': 'application/json; charset=utf-8' }), ...extra.headers },
          body: empty ? '' : JSON.stringify(content, null, 2),
        }
      }
      let u
      let found
      try {
        u = new URL(url, 'http://localhost')
        found = match(method === 'HEAD' ? 'GET' : method, u.pathname)
      } catch {
        return done(400, { error: 'That address is not valid.' })
      }
      if (!found.best)
        return found.allow.length
          ? done(405, { error: `${method} is not set up here. Try ${found.allow.join(', ')}.` }, { headers: { Allow: found.allow.join(', ') } })
          : done(404, { error: `Nothing is set up at ${u.pathname}.` })
      const { e, params } = found.best
      const extra = { delay: e.delay, endpoint: e.id }
      if (e.fail && chance() * 100 < e.fail) return done(500, { error: 'This request failed on purpose.' }, extra)
      if (e.action !== 'custom' && e.status >= 400) return done(e.status, { error: reason(e.status) }, extra)
      let parsed = null
      if (body && body.trim()) {
        try {
          parsed = JSON.parse(body)
        } catch {
          if (e.action !== 'custom') return done(400, { error: 'The request body is not valid JSON.' }, extra)
        }
      }
      const query = Object.fromEntries(u.searchParams)
      if (e.action !== 'custom') {
        const a = act(e, params, query, parsed)
        return done(a.status, a.body, { ...extra, headers: a.headers })
      }
      if (!e.body.trim()) return done(e.status, undefined, extra)
      let template
      try {
        template = JSON.parse(e.body)
      } catch {
        return done(500, { error: 'The response for this endpoint is not valid JSON.' }, extra)
      }
      const typed = Object.fromEntries(Object.entries(params).map(([k, v]) => [k, /^(0|[1-9]\d{0,14})$/.test(v) ? Number(v) : v]))
      const who = { first: pick(chance, FIRST), last: pick(chance, LAST) }
      return done(e.status, fill(template, { params: typed, query, body: parsed, random: chance, who, now, time: options.now ?? Date.now() }), extra)
    },
  }
}
