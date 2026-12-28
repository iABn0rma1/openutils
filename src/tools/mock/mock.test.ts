import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { applyRecord, emptyResource, endpointsFor, infer, readProject, renameResource, starter, type Endpoint, type Project } from './project'
import { createMock, MAKERS } from './runtime.js'
import { serverFile } from './server'

const now = Date.UTC(2026, 11, 28, 15)
const start = (change: (p: Project) => void = () => {}, random = () => 0.5) => {
  const p = starter()
  change(p)
  const m = createMock(p, { now, random })
  return (method: string, url: string, body?: unknown) => {
    const r = m.handle({ method, url, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) })
    return { ...r, json: r.body ? JSON.parse(r.body) : undefined }
  }
}
const custom = (e: Partial<Endpoint>): Endpoint => ({ id: 'x', method: 'GET', path: '/x', action: 'custom', resource: '', status: 200, delay: 0, fail: 0, body: '', ...e })

describe('data', () => {
  it('starts with the example and is the same every time', () => {
    const list = start()('GET', '/orders').json
    expect(list).toHaveLength(25)
    expect(list[0]).toMatchObject({ id: 1042, product: 'Ceramic mug', total: 24.5 })
    expect(list[1].id).toBe(1043)
    expect(start()('GET', '/orders').json).toEqual(list)
  })
  it('links records that exist, and matches names with emails', () => {
    const call = start()
    for (const o of call('GET', '/orders').json) expect(call('GET', `/customers/${o.customerId}`).status).toBe(200)
    const c = call('GET', '/customers/5').json
    expect(c.email.split('@')[0]).toBe(c.name.normalize('NFD').replace(/[^a-z ]/gi, '').toLowerCase().replace(' ', '.'))
    expect(c.address).toMatchObject({ city: expect.any(String) })
  })
  it('every kind of value works without settings', () => {
    for (const [k, make] of Object.entries(MAKERS)) expect(make(() => 0.99, '', { now, who: { first: 'A', last: 'B' } }), k).toBeDefined()
  })
  it('continues text ids', () => {
    const r = applyRecord(emptyResource('jobs'), { id: 'job_007', title: 'x' }, [])
    const m = createMock({ name: '', resources: [r], endpoints: endpointsFor('jobs') }, { now })
    expect(JSON.parse(m.handle({ method: 'GET', url: '/jobs?limit=3' }).body).map((x: any) => x.id)).toEqual(['job_007', 'job_008', 'job_009'])
    expect(JSON.parse(m.handle({ method: 'POST', url: '/jobs', body: '{}' }).body).id).toBe('job_032')
  })
})

describe('requests', () => {
  it('creates, changes and deletes', () => {
    const call = start()
    const made = call('POST', '/orders', { product: 'Bell', id: 5 })
    expect(made).toMatchObject({ status: 201, json: { id: 1067, product: 'Bell' }, headers: { Location: '/orders/1067' } })
    expect(call('PATCH', '/orders/1067', { total: 3, id: 9 }).json).toEqual({ id: 1067, product: 'Bell', total: 3 })
    expect(call('PUT', '/orders/1067', { total: 4 }).json).toEqual({ id: 1067, total: 4 })
    expect(call('DELETE', '/orders/1067')).toMatchObject({ status: 204, body: '' })
    expect(call('GET', '/orders/1067').status).toBe(404)
    expect(call('POST', '/orders', {}).json.id).toBe(1068)
  })
  it('filters, sorts, searches and pages', () => {
    const call = start()
    const all = call('GET', '/orders').json
    const paid = call('GET', '/orders?status=paid')
    expect(paid.json).toEqual(all.filter((o: any) => o.status === 'paid'))
    expect(paid.headers['X-Total-Count']).toBe(String(paid.json.length))
    const totals = call('GET', '/orders?sort=-total&limit=5').json.map((o: any) => o.total)
    expect(totals).toEqual(all.map((o: any) => o.total).sort((a: number, b: number) => b - a).slice(0, 5))
    expect(call('GET', '/orders?page=2&limit=10').json[0].id).toBe(1052)
    expect(call('GET', '/orders?utm=1').json).toHaveLength(25)
    expect(call('GET', '/customers?q=kochi').json.length).toBeGreaterThan(0)
    expect(call('GET', '/customers?address.city=Kochi').json[0].id).toBe(1)
  })
  it('wraps lists when asked', () => expect(start((p) => (p.resources[0].envelope = true))('GET', '/orders?limit=2').json).toMatchObject({ page: 1, limit: 2, total: 25 }))
  it('explains bad requests', () => {
    const call = start()
    expect(call('GET', '/nope').status).toBe(404)
    expect(call('DELETE', '/orders')).toMatchObject({ status: 405, headers: { Allow: 'GET, POST' } })
    expect(call('POST', '/orders', '{bad').status).toBe(400)
    expect(call('POST', '/orders', [1]).status).toBe(400)
    expect(call('GET', '/orders/%E0%A4%A').status).toBe(400)
  })
  it('follows status, delay and failure settings', () => {
    const call = start((p) => {
      Object.assign(p.endpoints[0], { status: 503, delay: 300 })
      p.endpoints[2].fail = 51
      p.endpoints[8].fail = 50
    })
    expect(call('GET', '/orders')).toMatchObject({ status: 503, delay: 300, json: { error: 'Service unavailable' } })
    expect(call('GET', '/orders/1042').status).toBe(500)
    expect(call('GET', '/customers/1').status).toBe(200)
  })
  it('fills in custom responses and keeps types', () => {
    const call = start((p) => p.endpoints.push(
      custom({ method: 'POST', path: '/a/{id}', body: '{"id":"{{params.id}}","t":"n {{params.id}} {{query.q}}","b":"{{body.user}}","m":"{{body.none}}","n":"{{integer:7-7}}","w":"{{now}}","u":"{{constructor}}"}' }),
      custom({ path: '/a/fixed', body: '[1]' }), custom({ path: '/a/:x', body: '[2]' }), custom({ path: '/bad', body: '{' }), custom({ path: '/none' }),
    ))
    expect(call('POST', '/a/12?q=z', { user: { a: 1 } }).json).toEqual({ id: 12, t: 'n 12 z', b: { a: 1 }, m: null, n: 7, w: new Date(now).toISOString(), u: null })
    expect(call('GET', '/a/fixed').json).toEqual([1])
    expect(call('GET', '/a/other').json).toEqual([2])
    expect(call('GET', '/bad').status).toBe(500)
    expect(call('GET', '/none')).toMatchObject({ status: 200, body: '' })
  })
})

describe('projects', () => {
  it.each<[string, unknown, string, string]>([
    ['email', 'a@b.co', 'email', ''], ['price', 10, 'price', '5-30'], ['createdAt', '2026-01-01T00:00:00Z', 'datetime', 'past'], ['dueDate', '2026-01-01', 'date', 'future'],
    ['status', 'paid', 'choice', 'paid, pending, active, done'], ['customerId', 4, 'ref', 'customers'], ['userId', 4, 'integer', '1-12'], ['tags', ['a'], 'fixed', '["a"]'], ['avatar', 'https://x.test/a', 'image', ''], ['temp', -4, 'integer', '-12-10'],
  ])('reads %s', (name, value, type, arg) => expect(infer(name, value, 'orders', ['customers'])).toEqual({ name, type, arg }))
  it('keeps settings that still fit when the record changes', () => {
    const o = starter().resources[0]
    const next = applyRecord(o, { ...o.example, status: 'lost', quantity: 'two', extra: true }, ['orders', 'customers'])
    expect(next.fields.find((f) => f.name === 'status')!.arg).toContain('shipped')
    expect(next.fields.find((f) => f.name === 'quantity')!.type).toBe('word')
    expect(next.fields.at(-1)).toEqual({ name: 'extra', type: 'boolean', arg: '' })
    expect(() => applyRecord(o, 5, [])).toThrow('object')
    expect(() => applyRecord(o, JSON.parse('{"__proto__":{"a":1}}'), [])).toThrow('field name')
  })
  it('renames links and paths', () => {
    const p = renameResource(starter(), 'customers', 'people')
    expect(p.endpoints.filter((e) => e.path.startsWith('/people'))).toHaveLength(6)
    expect(p.resources[0].fields.find((f) => f.type === 'ref')!.arg).toBe('people')
  })
  it('reads saved projects and drops anything unsafe', () => {
    const p = starter()
    const back = readProject(JSON.parse(JSON.stringify(p)))!
    expect(back.endpoints.map((e) => ({ ...e, id: '' }))).toEqual(p.endpoints.map((e) => ({ ...e, id: '' })))
    expect(back.resources).toEqual(p.resources)
    expect(readProject({ a: 1 })).toBeNull()
    const odd = readProject({ resources: [{ name: 'a', count: 1e9, fields: [{ name: '__proto__.x', type: 'word' }, { name: 'y', type: 'constructor' }] }, { name: '../b', fields: [] }], endpoints: [{ method: 'GET', path: '/a\nb', action: 'custom' }, { method: 'GET', path: '/a', action: 'list', resource: 'gone' }] })!
    expect(odd).toMatchObject({ resources: [{ name: 'a', count: 500, fields: [{ name: 'id' }] }], endpoints: [] })
  })
})

it('exports a server that answers like the preview', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'mock-'))
  const file = join(dir, 'mock-server.mjs')
  const p = starter()
  p.name = 'Tricky */ ` ${1}\nname'
  writeFileSync(file, serverFile(p, now))
  const child = spawn(process.execPath, [file], { env: { ...process.env, PORT: '0' } })
  try {
    const base = await new Promise<string>((resolve, reject) => {
      let out = ''
      child.stdout.on('data', (d) => {
        const m = /http:\/\/localhost:\d+/.exec((out += d))
        if (m) resolve(m[0].replace('localhost', '127.0.0.1'))
      })
      child.stderr.on('data', (d) => reject(new Error(String(d))))
      setTimeout(() => reject(new Error('no start')), 8000)
    })
    const call = start()
    const got = await fetch(`${base}/orders?sort=total&limit=3`)
    expect(await got.json()).toEqual(call('GET', '/orders?sort=total&limit=3').json)
    expect(got.headers.get('access-control-allow-origin')).toBe('*')
    expect(got.headers.get('x-total-count')).toBe('25')
    const made = await fetch(`${base}/orders`, { method: 'POST', body: '{"product":"Zoë 🎈"}' })
    expect([made.status, await made.json()]).toEqual([201, { id: 1067, product: 'Zoë 🎈' }])
    expect((await fetch(`${base}/__reset`, { method: 'POST' })).status).toBe(204)
    expect((await fetch(`${base}/orders/1067`)).status).toBe(404)
    expect((await fetch(`${base}/orders`, { method: 'OPTIONS' })).status).toBe(204)
    expect((await fetch(`${base}/orders`, { method: 'POST', body: 'x'.repeat(1_100_000) })).status).toBe(413)
  } finally {
    child.kill()
    await new Promise((r) => child.once('exit', r))
    rmSync(dir, { recursive: true, force: true })
  }
})
