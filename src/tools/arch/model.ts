import { isPart, PARTS, serviceName, type Cloud, type PartId } from './catalog'

export interface Item { id: string; part: PartId; cloud: Cloud; name: string; x: number; y: number }
export interface Line { id: string; from: string; to: string; label: string; dashed: boolean }
export interface Zone { id: string; name: string; x: number; y: number; w: number; h: number }
export interface Diagram { title: string; paper: 'light' | 'dark'; items: Item[]; lines: Line[]; zones: Zone[] }
export interface Box { x: number; y: number; w: number; h: number }

export const W = 210
export const H = 64
export const GRID = 10
const MAX = { items: 300, lines: 900, zones: 60 }
const FAR = 20_000

export const snap = (n: number) => Math.round(n / GRID) * GRID
const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n))
export const boxOf = (i: Item): Box => ({ x: i.x, y: i.y, w: W, h: H })
export const blank = (): Diagram => ({ title: 'Untitled', paper: 'light', items: [], lines: [], zones: [] })

/** The smallest number after a letter that is not taken. */
export function freshId(d: Diagram, letter: 'n' | 'l' | 'z'): string {
  const used = new Set([...d.items, ...d.lines, ...d.zones].map((x) => x.id))
  let n = 1
  while (used.has(letter + n)) n++
  return letter + n
}

export const isFull = (d: Diagram, what: keyof typeof MAX) => d[what].length >= MAX[what]

export function connect(d: Diagram, from: string, to: string): Diagram {
  if (from === to || isFull(d, 'lines') || d.lines.some((l) => l.from === from && l.to === to)) return d
  return { ...d, lines: [...d.lines, { id: freshId(d, 'l'), from, to, label: '', dashed: false }] }
}

export function remove(d: Diagram, id: string): Diagram {
  return { ...d, items: d.items.filter((i) => i.id !== id), zones: d.zones.filter((z) => z.id !== id), lines: d.lines.filter((l) => l.id !== id && l.from !== id && l.to !== id) }
}

const touches = (a: Box, b: Box, gap: number) => a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap

/** The free spot nearest to a point, so new parts never land on top of others. */
export function freeSpot(d: Diagram, x: number, y: number): { x: number; y: number } {
  const [px, py] = [snap(x), snap(y)]
  for (let ring = 0; ring < 40; ring++)
    for (let i = -ring; i <= ring; i++)
      for (let j = -ring; j <= ring; j++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== ring) continue
        const at = { x: px + i * 60, y: py + j * 50, w: W, h: H }
        if (!d.items.some((n) => touches(boxOf(n), at, 15))) return { x: at.x, y: at.y }
      }
  return { x: px, y: py }
}

const middle = (i: Item) => ({ x: i.x + W / 2, y: i.y + H / 2 })
/** Parts whose middle is inside a zone. They move along with it. */
export const inside = (d: Diagram, z: Zone) => d.items.filter((i) => { const m = middle(i); return m.x > z.x && m.x < z.x + z.w && m.y > z.y && m.y < z.y + z.h })

export function bounds(d: Diagram): Box {
  const all = [...d.items.map(boxOf), ...d.zones]
  if (!all.length) return { x: 0, y: 0, w: 900, h: 500 }
  const x = Math.min(...all.map((b) => b.x))
  const y = Math.min(...all.map((b) => b.y))
  return { x, y, w: Math.max(...all.map((b) => b.x + b.w)) - x, h: Math.max(...all.map((b) => b.y + b.h)) - y }
}

/**
 * What happens when a part stops. Everything that calls it, directly or through something else, is hit.
 * Everything that is only called through it goes quiet.
 */
export function impact(d: Diagram, down: string): { hit: Set<string>; quiet: Set<string> } {
  const walk = (starts: string[], next: (id: string) => string[]) => {
    const seen = new Set(starts)
    for (const id of seen) for (const n of next(id)) if (n !== down) seen.add(n)
    return seen
  }
  const out = (id: string) => d.lines.filter((l) => l.from === id).map((l) => l.to)
  const back = (id: string) => d.lines.filter((l) => l.to === id).map((l) => l.from)
  const hit = walk([down], back)
  hit.delete(down)
  const below = walk([down], out)
  // Still reached: anything that starts somewhere else and does not pass through the part that is down.
  const alive = walk(d.items.map((i) => i.id).filter((id) => id !== down && !below.has(id)), out)
  return { hit, quiet: new Set([...below].filter((id) => id !== down && !alive.has(id) && !hit.has(id))) }
}

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\ufffe\uffff]/g, ' ').slice(0, max) : '')
const num = (v: unknown, a: number, b: number) => (typeof v === 'number' && Number.isFinite(v) ? clamp(v, a, b) : null)
const list = (v: unknown, max: number): any[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object').slice(0, max) : [])

/** Reads a diagram from a file, link or storage and drops whatever does not belong in one. */
export function readDiagram(raw: unknown): Diagram | null {
  const r = raw as Record<string, unknown> | null
  if (!r || typeof r !== 'object' || !Array.isArray(r.items)) return null
  const ids = new Set<string>()
  const id = (v: unknown) => (typeof v === 'string' && /^[\w-]{1,40}$/.test(v) && !ids.has(v) ? (ids.add(v), v) : null)
  const items = list(r.items, MAX.items).flatMap((i): Item[] => {
    const [x, y] = [num(i.x, -FAR, FAR), num(i.y, -FAR, FAR)]
    if (!isPart(i.part) || x === null || y === null) return []
    const key = id(i.id)
    return key ? [{ id: key, part: i.part, cloud: ['aws', 'gcp', 'azure'].includes(i.cloud) ? i.cloud : 'any', name: text(i.name, 60), x, y }] : []
  })
  const known = new Set(items.map((i) => i.id))
  const lines = list(r.lines, MAX.lines).flatMap((l): Line[] => {
    if (!known.has(l.from) || !known.has(l.to) || l.from === l.to) return []
    const key = id(l.id)
    return key ? [{ id: key, from: l.from, to: l.to, label: text(l.label, 60), dashed: l.dashed === true }] : []
  })
  const zones = list(r.zones, MAX.zones).flatMap((z): Zone[] => {
    const [x, y, w, h] = [num(z.x, -FAR, FAR), num(z.y, -FAR, FAR), num(z.w, 80, FAR), num(z.h, 60, FAR)]
    if (x === null || y === null || w === null || h === null) return []
    const key = id(z.id)
    return key ? [{ id: key, name: text(z.name, 60), x, y, w, h }] : []
  })
  return { title: text(r.title, 80) || 'Untitled', paper: r.paper === 'dark' ? 'dark' : 'light', items, lines, zones }
}

export const nameOf = (i: Item) => i.name || serviceName(i.part, i.cloud)

/** The same diagram as Mermaid text, for READMEs and wikis. */
export function toMermaid(d: Diagram): string {
  const q = (s: string) => `"${s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/#/g, '&num;').replace(/&(\w+);/g, '#$1;')}"`
  const node = (i: Item) => {
    const service = serviceName(i.part, i.cloud)
    const label = q(i.name && i.name !== service ? `${i.name} (${service})` : service)
    return `${i.id}${PARTS[i.part].family === 'data' ? `[(${label})]` : `[${label}]`}`
  }
  // Mermaid boxes cannot overlap, so each part goes in the smallest zone around it.
  const home = new Map<string, string>()
  for (const z of [...d.zones].sort((a, b) => a.w * a.h - b.w * b.h)) for (const i of inside(d, z)) if (!home.has(i.id)) home.set(i.id, z.id)
  const rows = ['flowchart LR']
  for (const z of d.zones) {
    const mine = d.items.filter((i) => home.get(i.id) === z.id)
    if (mine.length) rows.push(`  subgraph ${z.id}[${q(z.name || 'Zone')}]`, ...mine.map((i) => `    ${node(i)}`), '  end')
  }
  rows.push(...d.items.filter((i) => !home.has(i.id)).map((i) => `  ${node(i)}`))
  rows.push(...d.lines.map((l) => `  ${l.from} ${l.dashed ? '-.->' : '-->'}${l.label ? `|${q(l.label)}|` : ''} ${l.to}`))
  return rows.join('\n')
}
