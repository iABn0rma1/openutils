import type { Repo } from './github'
import type { Year } from './report'

/** The drawing is SIZE wide with the heart of the tree in the middle. */
export const SIZE = 680
const HEART = 16
const EDGE = 318

export interface Ring { year: number; outer: string; grain: string[]; label: { x: number; y: number }; width: number }
export interface Dot { repo: Repo; year: number; x: number; y: number; r: number }

export const seedOf = (s: string) => [...s.toLowerCase()].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261)
export const chance = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) >>> 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const angleOf = (iso: string) => {
  const d = new Date(iso)
  const start = Date.UTC(d.getUTCFullYear(), 0)
  return ((d.getTime() - start) / (Date.UTC(d.getUTCFullYear() + 1, 0) - start)) * 2 * Math.PI
}

/** One ring per year, wider in years with more repositories. The same name always grows the same shape. */
export function grow(login: string, years: Year[], points = 96): { rings: Ring[]; dots: Dot[] } {
  const random = chance(seedOf(login))
  const phase = [2, 3, 5, 9].map((k, i) => ({ k, a: [0.02, 0.014, 0.007, 0.003][i] * (0.6 + random() * 0.8), p: random() * 7, drift: random() * 0.5 - 0.25 }))
  const weights = years.map((y) => 1 + 1.7 * Math.sqrt(y.repos.length))
  const unit = (EDGE - HEART) / weights.reduce((a, b) => a + b, 0)
  // Growth in from the heart (0) to the bark (1) shifts the outline slowly, so rings follow each other and never cross.
  const at = (radius: number, angle: number) => {
    const t = radius / EDGE
    const r = radius * (1 + phase.reduce((s, h) => s + h.a * Math.sin(h.k * angle + h.p + h.drift * t), 0))
    return { x: SIZE / 2 + r * Math.sin(angle), y: SIZE / 2 - r * Math.cos(angle) }
  }
  const line = (radius: number) => `M${Array.from({ length: points }, (_, i) => { const p = at(radius, (i / points) * 2 * Math.PI); return `${p.x.toFixed(1)} ${p.y.toFixed(1)}` }).join('L')}Z`

  let inner = HEART
  const dots: Dot[] = []
  const rings = years.map((y, i) => {
    const width = weights[i] * unit
    const outer = inner + width
    const lines = Math.min(5, Math.floor(width / 9))
    // Oldest first, so a dot stays where it is when GitHub answers in another order.
    ;[...y.repos].sort((a, b) => a.created_at.localeCompare(b.created_at)).forEach((repo) => {
      const r = Math.min(13, 2.8 + Math.log10(1 + repo.stargazers_count) * 1.9)
      const room = Math.max(0, width / 2 - r - 1)
      const p = at(inner + width / 2 + (random() * 2 - 1) * room, angleOf(repo.created_at))
      dots.push({ repo, year: y.year, x: p.x, y: p.y, r })
    })
    const ring = { year: y.year, outer: line(outer), grain: Array.from({ length: lines }, (_, k) => line(inner + (width * (k + 1)) / (lines + 1))), label: at(outer - Math.min(8, width / 2), 0), width }
    inner = outer
    return ring
  })
  // Small dots on top, so a famous project never hides a new one.
  return { rings, dots: dots.sort((a, b) => b.r - a.r) }
}
