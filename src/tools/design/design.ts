import { between, hex, inkOn, lch, neutrals, parseColor, partner, rgb, scale, SCHEMES, STEPS, type Scheme } from './color'

export interface Stop { color: string; at: number }
export interface Gradient { kind: 'linear' | 'radial' | 'conic'; angle: number; blend: 'oklch' | 'oklab' | 'srgb'; stops: Stop[] }
export interface Shadow { x: number; y: number; blur: number; spread: number; strength: number; layers: number; tint: boolean }
export interface Corners { mode: 'same' | 'each' | 'blob'; all: number; each: number[]; blob: number[]; smooth: boolean }
/** Everything a visitor can change. A null part follows the main colour. */
export interface Design {
  seed: string
  scheme: Scheme
  gradient: Gradient | null
  text: string | null
  surface: string | null
  shadow: Shadow
  corners: Corners
}

export const REACH = 32

export const starter = (): Design => ({
  seed: '#f2542d',
  scheme: 'near',
  gradient: null,
  text: null,
  surface: null,
  shadow: { x: 12, y: 28, blur: 56, spread: -4, strength: 62, layers: 4, tint: true },
  corners: { mode: 'same', all: 28, each: [48, 12, 48, 12], blob: [62, 40, 55, 34], smooth: false },
})

/** A background made from the main colour, kept either light or dark enough for text to stay readable. */
export function ownGradient(seed: string, scheme: Scheme): Gradient {
  const a = lch(seed)
  const b = lch(partner(seed, scheme))
  const bright = a.l > 0.6
  const stops = bright
    ? [hex({ ...a, l: 0.86, c: a.c * 0.75 }), hex({ ...a, l: Math.max(a.l, 0.7) }), hex({ ...b, l: 0.72 })]
    : [hex({ ...b, l: 0.52 }), hex({ ...a, l: Math.min(a.l, 0.5) }), hex({ ...a, l: 0.27, c: a.c * 0.7 })]
  return { kind: 'linear', angle: 145, blend: 'oklch', stops: stops.map((color, i) => ({ color, at: i * 50 })) }
}

export const sortStops = (stops: Stop[]) => [...stops].sort((a, b) => a.at - b.at)

export function gradientCss(g: Gradient, blend: Gradient['blend'] = g.blend, color: (s: Stop, i: number) => string = (s) => s.color): string {
  const space = blend === 'srgb' ? '' : ` in ${blend}`
  const head = { linear: `${g.angle}deg${space}`, radial: `circle at 50% 30%${space}`, conic: `from ${g.angle}deg at 50% 50%${space}` }[g.kind]
  return `${g.kind}-gradient(${head}, ${sortStops(g.stops).map((s, i) => `${color(s, i)} ${s.at}%`).join(', ')})`
}

/** Each layer is softer and further away than the last, the way real shadows spread. */
export function shadowCss(s: Shadow, dark: string): string {
  const [r, g, b] = s.tint ? rgb(dark) : [0, 0, 0]
  const n = (v: number) => `${Number(v.toFixed(1)) || 0}px`
  // Stacked layers multiply, so the total still comes out at the chosen strength.
  const alpha = Number((1 - (1 - s.strength / 100) ** (1 / s.layers)).toFixed(3))
  return Array.from({ length: s.layers }, (_, i) => {
    const t = (i + 1) / s.layers
    return `${n(s.x * t * t)} ${n(s.y * t * t)} ${n(s.blur * t * t)} ${n(s.spread * t)} rgb(${r} ${g} ${b} / ${alpha})`
  }).join(', ')
}

export function radiusCss(c: Corners): string {
  if (c.mode === 'same') return `${c.all}px`
  if (c.mode === 'each') return c.each.map((v) => `${v}px`).join(' ')
  const [top, right, bottom, left] = c.blob
  return `${top}% ${100 - top}% ${100 - bottom}% ${bottom}% / ${left}% ${right}% ${100 - right}% ${100 - left}%`
}

export interface Look {
  brand: string[]
  /** Which step is the chosen colour. */
  at: number
  second: string[]
  neutral: string[]
  gradient: Gradient
  text: string
  surface: string
  onBrand: string
  shadow: string
  radius: string
  /** Ink for text placed on the gradient, and whether it can be read everywhere on it. */
  ink: string
  inkReadable: boolean
}

export function look(d: Design): Look {
  const { colors: brand, at } = scale(d.seed)
  const gradient = d.gradient ?? ownGradient(d.seed, d.scheme)
  const s = sortStops(gradient.stops)
  const { ink, ratio } = inkOn(...s.slice(1).flatMap((x, i) => between(s[i].color, x.color)))
  return {
    brand, at, gradient, ink, inkReadable: ratio >= 4.5,
    second: scale(partner(d.seed, d.scheme)).colors,
    neutral: neutrals(d.seed),
    text: d.text ?? brand[10],
    surface: d.surface ?? brand[0],
    onBrand: inkOn(d.seed).ink,
    shadow: shadowCss(d.shadow, brand[10]),
    radius: radiusCss(d.corners),
  }
}

export type Format = 'css' | 'tailwind' | 'json'

export function exportCode(d: Design, format: Format): string {
  const l = look(d)
  const sets = [['brand', l.brand], ['second', l.second], ['neutral', l.neutral]] as const
  const gradient = gradientCss(l.gradient)
  if (format === 'json')
    return JSON.stringify({
      color: { ...Object.fromEntries(sets.map(([n, c]) => [n, Object.fromEntries(STEPS.map((s, i) => [s, c[i]]))])), text: l.text, surface: l.surface, onBrand: l.onBrand },
      gradient, shadow: l.shadow, radius: l.radius, ...(d.corners.smooth && { cornerShape: 'squircle' }),
    }, null, 2)
  const tw = format === 'tailwind'
  const pre = tw ? 'color-' : ''
  const lines = [
    ...sets.flatMap(([n, c]) => STEPS.map((s, i) => `--${pre}${n}-${s}: ${c[i]};`)),
    `--${pre}text: ${l.text};`,
    `--${pre}surface: ${l.surface};`,
    `--${pre}on-brand: ${l.onBrand};`,
    `--${tw ? 'background-image-' : 'gradient-'}brand: ${gradient};`,
    `--shadow-card: ${l.shadow};`,
    `--radius-card: ${l.radius};`,
  ]
  const smooth = d.corners.smooth ? `\n${tw ? '@utility smooth-corners' : '.smooth-corners'} {\n  corner-shape: squircle;\n}\n` : ''
  return `${tw ? '@theme' : ':root'} {\n${lines.map((x) => `  ${x}`).join('\n')}\n}\n${smooth}`
}

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {})

/** Reads a design from a link, a file or storage. Anything out of range falls back to the default. */
export function readDesign(raw: unknown): Design | null {
  const o = obj(raw)
  const color = (v: unknown) => {
    const c = typeof v === 'string' && v.length < 60 ? parseColor(v) : null
    return c && 'hex' in c ? c.hex : null
  }
  const seed = color(o.seed)
  if (!seed) return null
  const base = starter()
  const num = (v: unknown, lo: number, hi: number, or: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : or)
  const one = <T extends string>(v: unknown, all: readonly T[], or: T) => (all.includes(v as T) ? (v as T) : or)
  const four = (v: unknown, hi: number, or: number[]) => or.map((x, i) => num(Array.isArray(v) ? v[i] : null, 0, hi, x))
  const g = obj(o.gradient)
  const stops = (Array.isArray(g.stops) ? g.stops.slice(0, 5) : []).map(obj).flatMap((s) => {
    const c = color(s.color)
    return c ? [{ color: c, at: num(s.at, 0, 100, 0) }] : []
  })
  const sh = obj(o.shadow)
  const co = obj(o.corners)
  return {
    seed,
    scheme: one(o.scheme, Object.keys(SCHEMES) as Scheme[], base.scheme),
    gradient: stops.length < 2 ? null : { kind: one(g.kind, ['linear', 'radial', 'conic'], 'linear'), angle: num(g.angle, 0, 360, 145), blend: one(g.blend, ['oklch', 'oklab', 'srgb'], 'oklab'), stops },
    text: color(o.text),
    surface: color(o.surface),
    shadow: {
      x: num(sh.x, -REACH, REACH, base.shadow.x), y: num(sh.y, -REACH, REACH, base.shadow.y), blur: num(sh.blur, 0, 120, base.shadow.blur),
      spread: num(sh.spread, -30, 30, base.shadow.spread), strength: num(sh.strength, 0, 100, base.shadow.strength), layers: num(sh.layers, 1, 6, base.shadow.layers),
      tint: typeof sh.tint === 'boolean' ? sh.tint : true,
    },
    corners: { mode: one(co.mode, ['same', 'each', 'blob'], 'same'), all: num(co.all, 0, 80, base.corners.all), each: four(co.each, 80, base.corners.each), blob: four(co.blob, 100, base.corners.blob), smooth: co.smooth === true },
  }
}

/** A fresh design that still looks chosen: any hue, sensible lightness. */
export function surprise(random: () => number): Design {
  const pick = <T,>(a: readonly T[]) => a[Math.floor(random() * a.length)]
  const base = starter()
  const mode = pick(['same', 'same', 'each'] as const)
  return {
    ...base,
    seed: hex({ l: 0.42 + random() * 0.4, c: 0.12 + random() * 0.14, h: random() * 360 }),
    scheme: pick(['near', 'near', 'opposite', 'split', 'third'] as const),
    shadow: { ...base.shadow, x: Math.round(random() * 44) - 22, y: Math.round(12 + random() * 18), blur: Math.round(20 + random() * 60) },
    corners: { ...base.corners, mode, all: pick([0, 6, 16, 28, 44]), each: Array.from({ length: 4 }, () => pick([0, 8, 28, 64])) },
  }
}
