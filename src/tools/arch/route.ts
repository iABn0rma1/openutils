import { H, W, type Item } from './model'

export interface Point { x: number; y: number }

/** Room for text on a card, beside its icon. */
export const TEXT = W - 64

const STUB = 22

/** The corners of a line between two parts, with right angles only. A shifted line leaves room for one going back. */
export function route(a: Item, b: Item, shift = 0): Point[] {
  const ca = { x: a.x + W / 2, y: a.y + H / 2 }
  const cb = { x: b.x + W / 2, y: b.y + H / 2 }
  const across = Math.abs(cb.x - ca.x) - W
  const down = Math.abs(cb.y - ca.y) - H
  if (across >= STUB) {
    const s = Math.sign(cb.x - ca.x)
    const from = { x: ca.x + (s * W) / 2, y: ca.y + shift }
    const to = { x: cb.x - (s * W) / 2, y: cb.y + shift }
    if (from.y === to.y) return [from, to]
    // The turn sits close to the target, so lines from one part share a trunk only near their ends.
    const x = (from.x + to.x) / 2 + shift
    return [from, { x, y: from.y }, { x, y: to.y }, to]
  }
  const s = Math.sign(cb.y - ca.y) || 1
  if (down >= STUB) {
    const from = { x: ca.x + shift, y: ca.y + (s * H) / 2 }
    const to = { x: cb.x + shift, y: cb.y - (s * H) / 2 }
    if (from.x === to.x) return [from, to]
    const y = (from.y + to.y) / 2 + shift
    return [from, { x: from.x, y }, { x: to.x, y }, to]
  }
  // Too close for a line between them: go around the right side.
  const x = Math.max(ca.x, cb.x) + W / 2 + STUB
  return [{ x: ca.x + W / 2, y: ca.y }, { x, y: ca.y }, { x, y: cb.y }, { x: cb.x + W / 2, y: cb.y }]
}

const n = (v: number) => Math.round(v * 10) / 10

/** An SVG path with rounded corners. */
export function toPath(points: Point[], radius = 10): string {
  let d = `M${n(points[0].x)} ${n(points[0].y)}`
  for (let i = 1; i < points.length - 1; i++) {
    const [p, c, q] = [points[i - 1], points[i], points[i + 1]]
    const [l1, l2] = [Math.hypot(c.x - p.x, c.y - p.y), Math.hypot(q.x - c.x, q.y - c.y)]
    const r = Math.min(radius, l1 / 2, l2 / 2)
    if (!r) continue
    d += `L${n(c.x - ((c.x - p.x) / l1) * r)} ${n(c.y - ((c.y - p.y) / l1) * r)}Q${n(c.x)} ${n(c.y)} ${n(c.x + ((q.x - c.x) / l2) * r)} ${n(c.y + ((q.y - c.y) / l2) * r)}`
  }
  const end = points.at(-1)!
  return `${d}L${n(end.x)} ${n(end.y)}`
}

/** Where a label goes: the middle of the longest stretch. */
export function labelSpot(points: Point[]): Point {
  let best = 0
  let at = points[0]
  for (let i = 1; i < points.length; i++) {
    const [p, q] = [points[i - 1], points[i]]
    const l = Math.hypot(q.x - p.x, q.y - p.y)
    if (l > best) (best = l, at = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 })
  }
  return at
}

export const pathLength = (points: Point[]) => points.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - points[i].x, p.y - points[i].y), 0)

/** Shortens text to a width, judged by letter shapes, because nothing can be measured before the page is drawn. */
export function shorten(s: string, max: number, size: number): string {
  const wide = (c: string) => (/[\u1100-\uffdc\u{1f000}-\u{3ffff}]/u.test(c) ? 1.05 : /[mwMW@]/.test(c) ? 0.88 : /[A-Z\d]/.test(c) ? 0.66 : /[ijlI.,:;'|! ]/.test(c) ? 0.3 : 0.56) * size
  let w = 0
  const cs = [...s]
  for (let i = 0; i < cs.length; i++) {
    w += wide(cs[i])
    if (w > max) return `${cs.slice(0, Math.max(1, i - 1)).join('').trimEnd()}…`
  }
  return s
}
