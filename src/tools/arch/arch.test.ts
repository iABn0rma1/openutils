import { describe, expect, it } from 'vitest'
import { contrast } from '../design/color'
import { FAMILIES, lacks, PART_IDS, serviceName } from './catalog'
import { blank, boxOf, connect, freeSpot, freshId, H, impact, inside, readDiagram, remove, toMermaid, W, type Diagram, type Item } from './model'
import { official } from './official'
import { labelSpot, pathLength, route, shorten, TEXT, toPath } from './route'
import { STARTERS } from './starters'

const item = (id: string, x: number, y: number): Item => ({ id, part: 'server', cloud: 'any', name: '', x, y })
const graph = (ids: string, ...links: string[]): Diagram => ({ ...blank(), items: [...ids].map((id, i) => item(id, i * 300, 0)), lines: links.map((l, i) => ({ id: `l${i}`, from: l[0], to: l[1], label: '', dashed: false })) })

describe('parts', () => {
  it('has an official icon for every AWS service, and for nothing else', () => {
    for (const p of PART_IDS) {
      expect(!!official(p, 'aws'), p).toBe(serviceName(p, 'aws') !== serviceName(p, 'any'))
      for (const c of ['any', 'gcp', 'azure'] as const) expect(official(p, c)).toBeUndefined()
    }
  })
  it('has readable colours', () => { for (const f of Object.values(FAMILIES)) expect(contrast('#ffffff', f.color), f.name).toBeGreaterThanOrEqual(4.5) })
  it('names every part on every cloud, or says it has no match', () => {
    for (const id of PART_IDS) for (const c of ['any', 'aws', 'gcp', 'azure'] as const) expect(serviceName(id, c)).toBeTruthy()
    expect(PART_IDS.filter((p) => lacks(p, 'gcp'))).toEqual(['search', 'email'])
    expect(PART_IDS.filter((p) => lacks(p, 'aws') || lacks(p, 'azure'))).toEqual([])
    expect(lacks('user', 'aws')).toBe(false)
  })
  it('fits every service name on its card', () => {
    for (const id of PART_IDS) for (const c of ['any', 'aws', 'gcp', 'azure'] as const) expect(shorten(serviceName(id, c), TEXT, 12), serviceName(id, c)).not.toContain('…')
  })
})

describe('starters', () => {
  it.each(STARTERS.map((s) => [s.title, s] as const))('%s is complete and tidy', (_, s) => {
    expect(readDiagram(JSON.parse(JSON.stringify(s)))).toEqual(s)
    for (const a of s.items) for (const b of s.items) if (a.id < b.id) expect(Math.abs(a.x - b.x) >= W + 20 || Math.abs(a.y - b.y) >= H + 20, `${a.id} touches ${b.id}`).toBe(true)
    for (const i of s.items) expect(shorten(i.name, TEXT, 14), i.name).toBe(i.name)
  })
  it.each(STARTERS.map((s) => [s.title, s] as const))('%s has no line behind a card', (_, s) => {
    const at = new Map(s.items.map((i) => [i.id, i]))
    for (const l of s.lines) {
      const ps = route(at.get(l.from)!, at.get(l.to)!)
      for (let k = 1; k < ps.length; k++) for (const o of s.items) {
        if (o.id === l.from || o.id === l.to) continue
        const b = boxOf(o)
        const [x1, x2] = [Math.min(ps[k - 1].x, ps[k].x), Math.max(ps[k - 1].x, ps[k].x)]
        const [y1, y2] = [Math.min(ps[k - 1].y, ps[k].y), Math.max(ps[k - 1].y, ps[k].y)]
        expect(x2 > b.x && x1 < b.x + b.w && y2 > b.y && y1 < b.y + b.h, `${l.from} to ${l.to} crosses ${o.id}`).toBe(false)
      }
    }
  })
})

describe('editing', () => {
  it('connects once, and never to itself', () => {
    const d = connect(graph('ab'), 'a', 'b')
    expect(d.lines).toHaveLength(1)
    expect(connect(d, 'a', 'b')).toBe(d)
    expect(connect(d, 'a', 'a')).toBe(d)
    expect(connect(d, 'b', 'a').lines).toHaveLength(2)
  })
  it('takes the lines away with a part', () => expect(remove(graph('abc', 'ab', 'bc'), 'b')).toMatchObject({ items: [{ id: 'a' }, { id: 'c' }], lines: [] }))
  it('finds ids and spots that are free', () => {
    const d = graph('a')
    expect(freshId({ ...d, items: [item('n1', 0, 0), item('n3', 0, 0)] }, 'n')).toBe('n2')
    const p = freeSpot(d, 3, 4)
    expect(Math.abs(p.x) >= W + 15 || Math.abs(p.y) >= H + 15).toBe(true)
  })
  it('knows what a zone holds', () => expect(inside(graph('ab'), { id: 'z', name: '', x: -10, y: -10, w: 230, h: 100 }).map((i) => i.id)).toEqual(['a']))
})

describe('failure', () => {
  const sets = (d: Diagram, id: string) => { const r = impact(d, id); return [[...r.hit].sort().join(''), [...r.quiet].sort().join('')] }
  it('hits every caller and quiets what only it called', () => {
    expect(sets(graph('abcd', 'ab', 'bc', 'cd'), 'c')).toEqual(['ab', 'd'])
    expect(sets(graph('abcd', 'ab', 'bd', 'ac', 'cd'), 'b')).toEqual(['a', ''])
    expect(sets(graph('ab'), 'a')).toEqual(['', ''])
  })
  it('copes with loops', () => {
    expect(sets(graph('abc', 'ab', 'bc', 'ca'), 'b')).toEqual(['ac', ''])
    expect(sets(graph('abcd', 'ab', 'bc', 'cd', 'dc'), 'b')).toEqual(['a', 'cd'])
  })
})

describe('lines', () => {
  it('uses right angles and ends on the edges', () => {
    for (const [x, y] of [[400, 0], [400, 200], [-400, 90], [0, 300], [60, -300], [50, 20], [210, 70], [0, 0]]) {
      const ps = route(item('a', 0, 0), item('b', x, y), 5)
      for (let i = 1; i < ps.length; i++) expect(ps[i].x === ps[i - 1].x || ps[i].y === ps[i - 1].y, `${x},${y}`).toBe(true)
      expect(toPath(ps)).not.toContain('NaN')
      expect(pathLength(ps)).toBeGreaterThanOrEqual(0)
      expect(Number.isFinite(labelSpot(ps).x)).toBe(true)
    }
  })
  it('shortens long names', () => {
    expect(shorten('A very long name for a small card indeed', 132, 14)).toMatch(/^A very.*…$/)
    expect(shorten('数据库数据库数据库数据库', 100, 14).length).toBeLessThan(9)
  })
})

describe('reading files', () => {
  it('refuses what is not a diagram', () => { for (const v of [null, 5, 'x', {}, { items: 'no' }, []]) expect(readDiagram(v)).toBeNull() })
  it('drops broken pieces and keeps the rest', () => {
    const d = readDiagram({
      title: 5, paper: 'pink',
      items: [item('a', 0, 0), { ...item('a', 5, 5) }, { ...item('b', 0, 0), part: 'constructor' }, { ...item('c', 0, 0), x: null }, { ...item('"><script>', 0, 0) }, { ...item('d', 1e99, 0), cloud: 'ibm' }, null],
      lines: [{ id: 'l', from: 'a', to: 'd', dashed: 'yes' }, { id: 'm', from: 'a', to: 'zz' }, { id: 'a', from: 'a', to: 'd' }],
      zones: [{ id: 'z', name: 'Z', x: 0, y: 0, w: 1, h: 1 }, { id: 'y' }],
    })!
    expect(d.title).toBe('Untitled')
    expect(d.items.map((i) => [i.id, i.x, i.cloud])).toEqual([['a', 0, 'any'], ['d', 20000, 'any']])
    expect(d.lines).toEqual([{ id: 'l', from: 'a', to: 'd', label: '', dashed: false }])
    expect(d.zones).toMatchObject([{ id: 'z', w: 80, h: 60 }])
  })
})

it('writes Mermaid with quotes made safe', () => {
  const d = graph('ab', 'ab')
  d.items[0].name = 'Say "hi" <b> #1 & go'
  d.lines[0].label = 'a|b'
  const m = toMermaid({ ...d, zones: [{ id: 'z1', name: 'In [here]', x: -10, y: -10, w: 230, h: 100 }] })
  expect(m).toContain('subgraph z1["In [here]"]\n    a["Say #quot;hi#quot; #lt;b#gt; #num;1 #amp; go (Server)"]\n  end')
  expect(m).toContain('a -->|"a|b"| b')
})
