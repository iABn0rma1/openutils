/** Colour maths in OKLCH, where equal steps in lightness look equal to people. */
export interface Lch { l: number; c: number; h: number }
type Three = [number, number, number]

const toLinear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
const fromLinear = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
const round = (v: number, places: number) => Number(v.toFixed(places))

export const rgb = (hex: string): Three => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Three
const toHex = (c: Three) => `#${c.map((v) => Math.round(clamp(v) * 255).toString(16).padStart(2, '0')).join('')}`

function labToLinear(l: number, a: number, b: number): Three {
  const x = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const y = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const z = (l - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    4.0767416621 * x - 3.3077115913 * y + 0.2309699292 * z,
    -1.2684380046 * x + 2.6097574011 * y - 0.3413193965 * z,
    -0.0041960863 * x - 0.7034186147 * y + 1.707614701 * z,
  ]
}

export function lch(hex: string): Lch {
  const [r, g, b] = rgb(hex).map((v) => toLinear(v / 255))
  const x = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const y = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const z = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const l = 0.2104542553 * x + 0.793617785 * y - 0.0040720468 * z
  const a = 1.9779984951 * x - 2.428592205 * y + 0.4505937099 * z
  const bb = 0.0259040371 * x + 0.7827717662 * y - 0.808675766 * z
  const c = Math.hypot(a, bb)
  return c < 0.0005 ? { l, c: 0, h: 0 } : { l, c, h: ((Math.atan2(bb, a) * 180) / Math.PI + 360) % 360 }
}

/** Keeps lightness and hue, and lowers chroma until a screen can show the colour. */
export function hex({ l, c, h }: Lch): string {
  const at = (chroma: number) => labToLinear(clamp(l), chroma * Math.cos((h * Math.PI) / 180), chroma * Math.sin((h * Math.PI) / 180))
  const fits = (v: Three) => v.every((x) => x > -0.0005 && x < 1.0005)
  let lo = 0
  let hi = c
  if (!fits(at(c))) {
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2
      if (fits(at(mid))) lo = mid
      else hi = mid
    }
  } else lo = c
  return toHex(at(lo).map((v) => fromLinear(clamp(v))) as Three)
}

/** Reads hex, rgb(), hsl() and oklch(). Returns a problem in plain words when it cannot. */
export function parseColor(input: string): { hex: string } | { problem: string } {
  const s = input.trim().toLowerCase()
  const short = /^#?([\da-f]{3,8})$/.exec(s)
  if (short) {
    const d = short[1]
    if (d.length === 3) return { hex: `#${[...d].map((x) => x + x).join('')}` }
    if (d.length === 6) return { hex: `#${d}` }
    if ((d.length === 4 && d[3] === 'f') || (d.length === 8 && d.endsWith('ff'))) return parseColor(d.length === 4 ? d.slice(0, 3) : d.slice(0, 6))
    if (d.length === 4 || d.length === 8) return { problem: 'See-through colours are not supported here. Use a solid colour.' }
    return { problem: 'A hex colour has 3 or 6 digits, such as #f2542d.' }
  }
  const fn = /^(rgba?|hsla?|oklch)\(([^()]*)\)$/.exec(s)
  const parts = fn?.[2].split(/[\s,/]+/).filter(Boolean) ?? []
  const nums = parts.map((p) => parseFloat(p))
  const wellFormed = parts.every((p) => /^[-+]?(\d+\.?\d*|\.\d+)(%|deg)?$/.test(p))
  if (!fn || !wellFormed || nums.length < 3 || nums.length > 4) return { problem: 'Use a colour such as #f2542d, rgb(242 84 45), hsl(12 88% 56%) or oklch(0.66 0.2 35).' }
  if (nums.length === 4 && nums[3] / (parts[3].endsWith('%') ? 100 : 1) < 1) return { problem: 'See-through colours are not supported here. Use a solid colour.' }
  const [a, b, c] = nums
  const pct = (i: number, whole: number) => (parts[i].endsWith('%') ? nums[i] / 100 : nums[i] / whole)
  if (fn[1].startsWith('rgb')) return { hex: toHex([pct(0, 255), pct(1, 255), pct(2, 255)]) }
  if (fn[1] === 'oklch') return { hex: hex({ l: clamp(pct(0, 1)), c: Math.max(0, parts[1].endsWith('%') ? (b / 100) * 0.4 : b), h: ((c % 360) + 360) % 360 }) }
  const sat = clamp(b / 100)
  const light = clamp(c / 100)
  const f = (n: number) => {
    const k = (((n + a / 30) % 12) + 12) % 12
    return light - sat * Math.min(light, 1 - light) * Math.max(-1, Math.min(k - 3, 9 - k, 1))
  }
  return { hex: toHex([f(0), f(8), f(4)]) }
}

export function formats(h: string): [string, string][] {
  const [r, g, b] = rgb(h)
  const [x, y, z] = [r / 255, g / 255, b / 255]
  const max = Math.max(x, y, z)
  const min = Math.min(x, y, z)
  const d = max - min
  const light = (max + min) / 2
  const hue = !d ? 0 : max === x ? ((y - z) / d + 6) % 6 : max === y ? (z - x) / d + 2 : (x - y) / d + 4
  const sat = !d ? 0 : d / (1 - Math.abs(2 * light - 1))
  const o = lch(h)
  return [
    ['Hex', h],
    ['RGB', `rgb(${r} ${g} ${b})`],
    ['HSL', `hsl(${round(hue * 60, 1)} ${round(sat * 100, 1)}% ${round(light * 100, 1)}%)`],
    ['OKLCH', `oklch(${round(o.l, 3)} ${round(o.c, 3)} ${round(o.h, 1)})`],
  ]
}

const luminance = (h: string) => {
  const [r, g, b] = rgb(h).map((v) => toLinear(v / 255))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG 2 contrast ratio, from 1 to 21. */
export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)]
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

/** Rounded down, so 4.499 never reads as a pass. */
export const ratioText = (r: number) => (Math.floor(r * 100 + 1e-9) / 100).toString()

/** The smallest change in lightness that makes `color` readable against `other`. */
export function nearestReadable(color: string, other: string, target: number): string | null {
  if (contrast(color, other) >= target) return color
  const from = lch(color)
  const options = [0, 1].flatMap((end) => {
    if (contrast(hex({ ...from, l: end }), other) < target) return []
    // Close in on the point where it starts to pass. `far` always passes.
    let near = from.l
    let far: number = end
    for (let i = 0; i < 12; i++) {
      const mid = (near + far) / 2
      if (contrast(hex({ ...from, l: mid }), other) >= target) far = mid
      else near = mid
    }
    return [far]
  })
  if (!options.length) return null
  return hex({ ...from, l: options.reduce((x, y) => (Math.abs(y - from.l) < Math.abs(x - from.l) ? y : x)) })
}

/** Black or white ink, whichever reads better on every one of these colours. */
export function inkOn(...colors: string[]): { ink: string; ratio: number } {
  const worst = (ink: string) => Math.min(...colors.map((c) => contrast(ink, c)))
  const white = worst('#ffffff')
  if (white >= 4.5) return { ink: '#ffffff', ratio: white }
  const soft = worst('#0d0d12')
  if (soft >= 4.5) return { ink: '#0d0d12', ratio: soft }
  const black = worst('#000000')
  return black > white ? { ink: '#000000', ratio: black } : { ink: '#ffffff', ratio: white }
}

export const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const
const LIGHT = [0.975, 0.945, 0.89, 0.82, 0.73, 0.64, 0.555, 0.475, 0.4, 0.335, 0.25]
const CHROMA = [0.18, 0.32, 0.55, 0.78, 0.95, 1, 1, 0.92, 0.8, 0.68, 0.5]

/** Eleven steps from light to dark. The colour itself is always one of them, unchanged. */
export function scale(seed: string): { colors: string[]; at: number } {
  const s = lch(seed)
  const at = LIGHT.reduce((best, l, i) => (Math.abs(l - s.l) < Math.abs(LIGHT[best] - s.l) ? i : best), 0)
  const shift = s.l - LIGHT[at]
  const colors = LIGHT.map((l, i) => {
    if (i === at) return seed
    const share = i < at ? i / at : (10 - i) / (10 - at)
    return hex({ l: clamp(l + shift * share), c: s.c < 0.01 ? s.c : s.c * Math.min(3, CHROMA[i] / CHROMA[at]), h: s.h })
  })
  return { colors, at }
}

export const SCHEMES = {
  near: ['Neighbour', 38],
  opposite: ['Opposite', 180],
  split: ['Split', 150],
  third: ['Third', 120],
  same: ['Same hue', 0],
} as const
export type Scheme = keyof typeof SCHEMES

export const partner = (seed: string, scheme: Scheme) => {
  const s = lch(seed)
  return scheme === 'same' ? seed : hex({ ...s, h: (s.h + SCHEMES[scheme][1]) % 360 })
}

/** Greys with a trace of the main colour, so they sit well beside it. */
export const neutrals = (seed: string) => {
  const s = lch(seed)
  return LIGHT.map((l) => hex({ l, c: Math.min(s.c, 0.014), h: s.h }))
}

/** Points along the blend between two colours. */
export const between = (a: string, b: string, n = 5): string[] => {
  const [x, y] = [lch(a), lch(b)]
  const turn = ((((y.h - x.h) % 360) + 540) % 360) - 180
  return Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1)
    return hex({ l: x.l + (y.l - x.l) * t, c: x.c + (y.c - x.c) * t, h: (x.h + turn * t + 360) % 360 })
  })
}
