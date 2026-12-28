import { MAKERS } from './runtime.js'

export const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const
export type Method = (typeof METHODS)[number]
export type Action = 'list' | 'read' | 'create' | 'replace' | 'update' | 'remove' | 'custom'

export interface Field {
  /** Dots make nested objects, as in address.city. */
  name: string
  type: string
  /** A range, a list of choices, a linked resource or a fixed value. */
  arg: string
}
export interface Resource {
  name: string
  fields: Field[]
  count: number
  /** Wraps lists as { data, page, limit, total }. */
  envelope: boolean
  example: Record<string, unknown>
}
export interface Endpoint {
  id: string
  method: Method
  path: string
  action: Action
  resource: string
  status: number
  delay: number
  /** Percentage of requests that fail with a 500. */
  fail: number
  /** Response of a custom endpoint, as JSON text. */
  body: string
}
export interface Project {
  name: string
  resources: Resource[]
  endpoints: Endpoint[]
}

export const TYPES: [string, string, string?][] = [
  ['fullName', 'Full name'], ['firstName', 'First name'], ['lastName', 'Last name'], ['email', 'Email'], ['phone', 'Phone'],
  ['company', 'Company'], ['product', 'Product name'], ['street', 'Street'], ['city', 'City'], ['country', 'Country'],
  ['word', 'Word'], ['sentence', 'Sentence'], ['paragraph', 'Paragraph'], ['integer', 'Whole number', '1-100'], ['price', 'Price', '5-200'],
  ['boolean', 'True or false'], ['date', 'Date', 'past or future'], ['datetime', 'Date and time', 'past or future'],
  ['uuid', 'UUID'], ['url', 'Web address'], ['image', 'Image address'], ['choice', 'One of a list', 'new, paid, sent'], ['fixed', 'Fixed value', '[1, 2]'],
]
export const STATUSES: [number, string][] = [
  [200, 'OK'], [201, 'Created'], [202, 'Accepted'], [204, 'No content'], [400, 'Bad request'], [401, 'Unauthorized'], [403, 'Forbidden'],
  [404, 'Not found'], [409, 'Conflict'], [422, 'Invalid data'], [429, 'Too many requests'], [500, 'Server error'], [503, 'Unavailable'],
]

export const newId = () => crypto.randomUUID().slice(0, 8)
const isObject = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v)

const NAME = /^[A-Za-z][\w-]{0,39}$/
/** Why a resource name cannot be used, or null. */
export const nameProblem = (name: string, others: string[]) =>
  !NAME.test(name) ? 'Use letters, digits, - and _, starting with a letter.' : others.includes(name) ? 'That name is already taken.' : null

const RESERVED = new Set(['__proto__', 'constructor', 'prototype'])
export const fieldOk = (name: string) => name.length <= 100 && name.split('.').every((k) => k !== '' && !RESERVED.has(k))
export const pathOk = (path: string) => /^\/[\w\-./:{}~@]*$/.test(path) && path.length <= 200

const singular = (s: string) => (/ies$/i.test(s) ? s.slice(0, -3) + 'y' : /(ss|us)$/i.test(s) ? s : s.replace(/s$/i, ''))

/** Chooses a kind of data from a field's name and one value of it. */
export function infer(name: string, value: unknown, resource: string, resources: string[]): Field {
  const f = (type: string, arg = ''): Field => ({ name, type, arg })
  const key = name.split('.').at(-1)!
  const k = key.replace(/([a-z\d])([A-Z])/g, '$1_$2').toLowerCase()
  const has = (re: RegExp) => re.test(k)
  if (Array.isArray(value) || value === null || isObject(value)) return f('fixed', JSON.stringify(value))
  if (typeof value === 'boolean') return f('boolean')
  const link = /^(.+?)[_-]?id$/.exec(k)?.[1]
  const to = link && resources.find((r) => singular(r).toLowerCase() === link)
  if (to && name !== 'id') return f('ref', to)
  if (typeof value === 'number') {
    if (has(/price|total|amount|cost|fee|balance|salary|revenue/) || !Number.isInteger(value)) return f('price', `${Math.min(5, Math.floor(value))}-${Math.max(20, Math.ceil(Math.abs(value) * 3))}`)
    if (has(/^age$/)) return f('integer', '18-80')
    if (has(/year/)) return f('integer', '1990-2026')
    if (has(/rating|stars/)) return f('integer', '1-5')
    if (has(/percent|progress|score/)) return f('integer', '0-100')
    return f('integer', `${Math.min(value, value < 0 ? value * 3 : 1)}-${Math.max(10, value * 3)}`)
  }
  const s = String(value)
  const time = has(/due|expire|expiry|end|until|deadline|renew|deliver/) ? 'future' : 'past'
  if (/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(s)) return f('datetime', time)
  if (/^\d{4}-\d\d-\d\d$/.test(s)) return f('date', time)
  if (/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(s)) return f('uuid')
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) || has(/email/)) return f('email')
  if (/^https?:\/\//.test(s)) return f(has(/image|avatar|photo|picture|thumb|logo/) || /\.(png|jpe?g|webp|gif)$/i.test(s) ? 'image' : 'url')
  if (has(/first_?name|given/)) return f('firstName')
  if (has(/last_?name|surname|family/)) return f('lastName')
  if (has(/company|employer|organi[sz]ation|brand|vendor|supplier/)) return f('company')
  if (has(/phone|mobile|^tel/)) return f('phone')
  if (has(/^city|town/)) return f('city')
  if (has(/country/)) return f('country')
  if (has(/street|address/)) return f('street')
  if (has(/^name$|full_?name|title/) && /product|item|good|sku/i.test(resource)) return f('product')
  if (has(/^product$|^item$/)) return f('product')
  if (has(/^name$|full_?name|author|customer|owner|assignee|contact|^user$/)) return f('fullName')
  if (has(/status|state|role|type|kind|category|plan|priority|level|currency|gender|size|colou?r/)) {
    const usual: Record<string, string[]> = { status: ['pending', 'active', 'done'], role: ['admin', 'editor', 'viewer'], priority: ['low', 'medium', 'high'], plan: ['free', 'pro', 'team'], currency: ['USD', 'EUR', 'INR'] }
    return f('choice', [...new Set([s, ...(usual[k] ?? [])])].join(', '))
  }
  if (s.length > 90) return f('paragraph')
  if (/\s/.test(s) || has(/title|description|note|comment|message|text|summary/)) return f('sentence')
  return f('word')
}

/** Splits a record into fields. Small nested objects become dotted names. */
function leaves(o: Record<string, unknown>, prefix = '', depth = 0): [string, unknown][] {
  return Object.entries(o).flatMap(([k, v]): [string, unknown][] => {
    const name = prefix + k
    // A key that holds a dot cannot be told apart from nesting, so its parent stays whole.
    if (isObject(v) && Object.keys(v).length && depth < 4 && !Object.keys(v).some((x) => x.includes('.'))) return leaves(v, `${name}.`, depth + 1)
    return [[name, v]]
  })
}

const kind = (v: unknown) => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v)
const MAKES: Record<string, string> = { integer: 'number', price: 'number', boolean: 'boolean' }

export class RecordError extends Error {}

/** Applies an edited example record, keeping field settings that still fit. */
export function applyRecord(resource: Resource, value: unknown, resources: string[]): Resource {
  const one = Array.isArray(value) ? value[0] : value
  if (!isObject(one)) throw new RecordError('This needs to be one JSON object, such as {"name": "Desk lamp"}.')
  if (Object.keys(one).some((k) => k.includes('.'))) throw new RecordError('Keys with a dot in them are not supported.')
  const found = leaves(one)
  if (found.length > 60) throw new RecordError('That record has more than 60 fields. Try a smaller one.')
  const bad = found.find(([n]) => !fieldOk(n))
  if (bad) throw new RecordError(`"${bad[0]}" cannot be used as a field name.`)
  const old = new Map(resource.fields.map((f) => [f.name, f]))
  const fields = found.map(([name, v]): Field => {
    const before = old.get(name)
    if (name === 'id') return { name, type: /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(String(v)) ? 'uuid' : 'id', arg: '' }
    if (before?.type === 'ref') return before
    if (before && before.type !== 'fixed' && (MAKES[before.type] ?? 'string') === kind(v)) return before
    return infer(name, v, resource.name, resources.filter((r) => r !== resource.name))
  })
  if (!found.some(([n]) => n === 'id')) fields.unshift({ name: 'id', type: 'id', arg: '1' })
  return { ...resource, fields, example: one }
}

export const emptyResource = (name: string): Resource => ({ name, fields: [], count: 25, envelope: false, example: {} })

export function endpointsFor(name: string): Endpoint[] {
  const make = (method: Method, path: string, action: Action, status: number): Endpoint => ({ id: newId(), method, path, action, resource: name, status, delay: 0, fail: 0, body: '' })
  return [
    make('GET', `/${name}`, 'list', 200), make('POST', `/${name}`, 'create', 201), make('GET', `/${name}/:id`, 'read', 200),
    make('PUT', `/${name}/:id`, 'replace', 200), make('PATCH', `/${name}/:id`, 'update', 200), make('DELETE', `/${name}/:id`, 'remove', 204),
  ]
}

export function renameResource(p: Project, from: string, to: string): Project {
  return {
    ...p,
    resources: p.resources.map((r) => ({ ...r, name: r.name === from ? to : r.name, fields: r.fields.map((f) => (f.type === 'ref' && f.arg === from ? { ...f, arg: to } : f)) })),
    endpoints: p.endpoints.map((e) => (e.resource === from ? { ...e, resource: to, path: e.path.split('/').map((s) => (s === from ? to : s)).join('/') } : e)),
  }
}

export function starter(): Project {
  const names = ['orders', 'customers']
  const orders = applyRecord(emptyResource('orders'), { id: 1042, customerId: 1, product: 'Ceramic mug', quantity: 2, total: 24.5, status: 'paid', placedAt: '2026-12-21T09:14:00.000Z' }, names)
  const customers = applyRecord(emptyResource('customers'), { id: 1, name: 'Priya Nair', email: 'priya.nair@example.com', address: { city: 'Kochi', country: 'India' }, newsletter: true }, names)
  orders.fields = orders.fields.map((f) => (f.name === 'status' ? { ...f, arg: 'paid, shipped, delivered, cancelled' } : f))
  return {
    name: 'Corner shop',
    resources: [orders, { ...customers, count: 12 }],
    endpoints: [
      ...endpointsFor('orders'), ...endpointsFor('customers'),
      { id: newId(), method: 'POST', path: '/login', action: 'custom', resource: '', status: 200, delay: 0, fail: 0, body: '{\n  "token": "{{uuid}}",\n  "email": "{{body.email}}",\n  "signedInAt": "{{now}}"\n}' },
    ],
  }
}

const clamp = (v: unknown, min: number, max: number, or: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : or)
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '')

/** Rebuilds a project from a file, link or storage. Null when it is not one. */
export function readProject(raw: unknown): Project | null {
  if (!isObject(raw) || !Array.isArray(raw.resources) || !Array.isArray(raw.endpoints)) return null
  const resources: Resource[] = []
  for (const r of raw.resources.slice(0, 20)) {
    if (!isObject(r) || typeof r.name !== 'string' || nameProblem(r.name, resources.map((x) => x.name)) || !Array.isArray(r.fields)) continue
    const seen = new Set<string>()
    const fields = r.fields.slice(0, 60).flatMap((f): Field[] => {
      if (!isObject(f) || typeof f.name !== 'string' || !fieldOk(f.name) || seen.has(f.name) || typeof f.type !== 'string') return []
      if (!Object.hasOwn(MAKERS, f.type) && f.type !== 'ref' && f.type !== 'id') return []
      seen.add(f.name)
      return [{ name: f.name, type: f.type, arg: text(f.arg, 5000) }]
    })
    if (!seen.has('id')) fields.unshift({ name: 'id', type: 'id', arg: '1' })
    resources.push({ name: r.name, fields, count: clamp(r.count, 0, 500, 25), envelope: r.envelope === true, example: isObject(r.example) ? r.example : {} })
  }
  const actions = ['list', 'read', 'create', 'replace', 'update', 'remove', 'custom']
  const endpoints = raw.endpoints.slice(0, 200).flatMap((e): Endpoint[] => {
    if (!isObject(e) || typeof e.path !== 'string' || !pathOk(e.path) || !METHODS.includes(e.method as Method) || !actions.includes(e.action as string)) return []
    if (e.action !== 'custom' && !resources.some((r) => r.name === e.resource)) return []
    return [{
      id: newId(), method: e.method as Method, path: e.path, action: e.action as Action, resource: e.action === 'custom' ? '' : (e.resource as string),
      status: clamp(e.status, 200, 599, 200), delay: clamp(e.delay, 0, 10_000, 0), fail: clamp(e.fail, 0, 100, 0), body: text(e.body, 200_000),
    }]
  })
  return resources.length || endpoints.length ? { name: text(raw.name, 60) || 'My API', resources, endpoints } : null
}
