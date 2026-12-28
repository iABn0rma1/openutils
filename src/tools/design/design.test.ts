import { compile } from 'tailwindcss'
import { describe, expect, it } from 'vitest'
import { between, contrast, formats, hex, inkOn, lch, nearestReadable, parseColor, partner, ratioText, scale, SCHEMES, type Scheme } from './color'
import { exportCode, gradientCss, look, ownGradient, radiusCss, readDesign, shadowCss, starter, surprise } from './design'
import { dataUri, shrink, SVG_DEFAULTS, SvgError } from './svg'

const seeds = ['#000000', '#ffffff', '#808080', '#ff0000', '#ffff00', '#00ff00', '#0000ff', '#f2542d', '#0a56b8', '#123456', '#fde68a']
for (let h = 0; h < 360; h += 20) for (const l of [0.3, 0.45, 0.59, 0.61, 0.75, 0.9]) seeds.push(hex({ l, c: 0.2, h }))
const of = (s: string) => {
  const c = parseColor(s)
  return 'hex' in c ? c.hex : c.problem
}

describe('colours', () => {
  it('matches published OKLCH values', () => {
    const red = lch('#ff0000')
    expect(red.l).toBeCloseTo(0.628, 3)
    expect(red.c).toBeCloseTo(0.2577, 3)
    expect(red.h).toBeCloseTo(29.23, 1)
  })
  it('survives a round trip', () => { for (const s of seeds) expect(hex(lch(s))).toBe(s) })
  it('reads every format it writes', () => {
    for (const s of ['#f2542d', '#0a56b8', '#808080']) for (const [, text] of formats(s)) {
      const got = parseColor(text) as { hex: string }
      for (const i of [1, 3, 5]) expect(Math.abs(parseInt(got.hex.slice(i, i + 2), 16) - parseInt(s.slice(i, i + 2), 16))).toBeLessThanOrEqual(1)
    }
  })
  it('reads loose input', () => {
    expect(of('F00')).toBe('#ff0000')
    expect(of('rgb(255, 0, 0)')).toBe('#ff0000')
    expect(of('rgba(100% 0% 0% / 1)')).toBe('#ff0000')
    expect(of('hsl(-240deg 100% 50%)')).toBe('#00ff00')
    expect(of('#f00f')).toBe('#ff0000')
  })
  it('explains bad input', () => {
    expect(of('#ff000080')).toMatch(/See-through/)
    expect(of('rgb(1 2 3 / 50%)')).toMatch(/See-through/)
    expect(of('#12345')).toMatch(/3 or 6 digits/)
    for (const s of ['', 'tomato-ish', 'rgb(1 2)', 'rgb(a b c)', 'url(x)']) expect(of(s)).toMatch(/Use a colour/)
  })
})

describe('contrast', () => {
  it('matches WCAG', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21)
    expect(ratioText(contrast('#777777', '#ffffff'))).toBe('4.47')
    expect(contrast('#767676', '#ffffff')).toBeGreaterThan(4.5)
  })
  it('never rounds up to a pass', () => expect(ratioText(4.4999)).toBe('4.49'))
  it('suggests a small change that really passes', () => {
    const fix = nearestReadable('#777777', '#ffffff', 4.5)!
    expect(contrast(fix, '#ffffff')).toBeGreaterThanOrEqual(4.5)
    expect(Math.abs(lch(fix).l - lch('#777777').l)).toBeLessThan(0.02)
    for (const s of seeds) for (const b of seeds) { const f = nearestReadable(s, b, 4.5); expect(f && contrast(f, b)).toBeGreaterThanOrEqual(4.5) }
  })
  it('says when nothing can pass', () => expect(nearestReadable('#808080', '#808080', 7)).toBeNull())
  it('always finds readable ink for one colour', () => { for (const s of seeds) expect(inkOn(s).ratio).toBeGreaterThanOrEqual(4.5) })
})

describe('palette', () => {
  it('keeps the chosen colour and runs from light to dark', () => {
    for (const s of seeds) {
      const { colors, at } = scale(s)
      expect(colors[at]).toBe(s)
      expect(colors).toHaveLength(11)
      const l = colors.map((c) => lch(c).l)
      for (let i = 1; i < 11; i++) expect(l[i], `${s} step ${i}`).toBeLessThan(l[i - 1] + 0.004)
    }
  })
  it('keeps greys grey', () => { for (const c of scale('#808080').colors) expect(lch(c).c).toBeLessThan(0.002) })
  it('has text that reads on its own surface', () => { for (const seed of seeds) { const l = look({ ...starter(), seed }); expect(contrast(l.text, l.surface), seed).toBeGreaterThan(7) } })
  it('turns the hue for the second colour', () => expect(lch(partner('#0a56b8', 'opposite')).h).toBeCloseTo((lch('#0a56b8').h + 180) % 360, -1))
})

describe('gradient', () => {
  it('stays readable across its whole width for any colour', () => {
    for (const seed of seeds) for (const scheme of Object.keys(SCHEMES) as Scheme[]) expect(look({ ...starter(), seed, scheme }).inkReadable, `${seed} ${scheme}`).toBe(true)
  })
  it('knows when text cannot be read on it', () => {
    const gradient = { ...ownGradient('#0a56b8', 'near'), stops: [{ color: '#000000', at: 0 }, { color: '#ffffff', at: 100 }] }
    expect(look({ ...starter(), gradient }).inkReadable).toBe(false)
  })
  it('writes CSS with stops in order', () => {
    const g = { kind: 'linear' as const, angle: 90, blend: 'oklab' as const, stops: [{ color: '#ffffff', at: 100 }, { color: '#000000', at: 0 }] }
    expect(gradientCss(g)).toBe('linear-gradient(90deg in oklab, #000000 0%, #ffffff 100%)')
    expect(gradientCss(g, 'srgb')).toBe('linear-gradient(90deg, #000000 0%, #ffffff 100%)')
    expect(gradientCss({ ...g, kind: 'radial' })).toContain('circle at 50% 30% in oklab')
  })
  it('blends the short way round the colour wheel', () => expect(between('#ff0000', '#ff00aa').map((c) => lch(c).h).every((h) => h > 330 || h < 40)).toBe(true))
})

describe('shadow and corners', () => {
  const s = { x: 10, y: 20, blur: 40, spread: -4, strength: 50, layers: 1, tint: false }
  it('is exactly what was set with one layer', () => expect(shadowCss(s, '#123456')).toBe('10px 20px 40px -4px rgb(0 0 0 / 0.5)'))
  it('adds up to the same strength with more layers', () => {
    const css = shadowCss({ ...s, layers: 4 }, '#123456')
    const a = [...css.matchAll(/\/ ([\d.]+)\)/g)].map((m) => Number(m[1]))
    expect(a).toHaveLength(4)
    expect(1 - a.reduce((left, x) => left * (1 - x), 1)).toBeCloseTo(0.5, 2)
    expect(css).toMatch(/10px 20px 40px -4px [^,]+$/)
  })
  it('writes blobs whose opposite corners meet', () => {
    const [h, v] = radiusCss({ ...starter().corners, mode: 'blob', blob: [60, 30, 45, 20] }).split(' / ').map((x) => x.split(' ').map(parseFloat))
    expect(h).toEqual([60, 40, 55, 45])
    expect(v).toEqual([20, 30, 70, 80])
  })
})

describe('export', () => {
  it('makes Tailwind classes that work', async () => {
    const css = (await compile(`${exportCode({ ...starter(), corners: { ...starter().corners, smooth: true } }, 'tailwind')}\n@tailwind utilities;`)).build(['bg-brand-500', 'text-on-brand', 'bg-brand', 'shadow-card', 'rounded-card', 'smooth-corners'])
    for (const c of ['.bg-brand-500', '.text-on-brand', '.bg-brand ', '.shadow-card', '.rounded-card', '.smooth-corners']) expect(css).toContain(c)
    expect(css).toMatch(/\.bg-brand \{\s*background-image/)
  })
  it('writes valid JSON and balanced CSS', () => {
    expect(JSON.parse(exportCode(starter(), 'json')).color.brand).toBeTypeOf('object')
    expect(exportCode(starter(), 'css').match(/--[\w-]+:/g)).toHaveLength(39)
  })
})

describe('saved designs', () => {
  it('come back unchanged', () => {
    let n = 1
    const random = () => (n = (n * 16807) % 2147483647) / 2147483647
    for (let i = 0; i < 40; i++) { const d = { ...surprise(random), gradient: ownGradient('#0a56b8', 'near') }; expect(readDesign(JSON.parse(JSON.stringify(d)))).toEqual(d) }
  })
  it('cannot carry anything but numbers and colours', () => {
    expect(readDesign(null)).toBeNull()
    expect(readDesign({ seed: 'url(https://x)' })).toBeNull()
    const d = readDesign({ seed: '#fff', scheme: 'constructor', gradient: { angle: '1;}', stops: [{ color: 'red;}' }, { color: '#000' }] }, shadow: { blur: 1e9, layers: 1e9 }, corners: { each: ['x', -5] } })!
    expect(d).toMatchObject({ scheme: 'near', gradient: null, shadow: { blur: 120, layers: 6 }, corners: { each: [48, 0, 48, 12] } })
  })
})

describe('SVG', () => {
  const icon = '<?xml version="1.0"?>\n<!-- made by hand -->\n<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><g id="Layer_1"><path id="a" fill="#ff0000" d="M 10.123456 10.000000 L 20.000000 20.000000 Z"/></g></svg>'
  it('gets smaller and keeps the viewBox', () => {
    const r = shrink(icon, SVG_DEFAULTS)
    expect(r.svg.length).toBeLessThan(icon.length / 1.5)
    expect(r.svg).toContain('viewBox="0 0 24 24"')
    expect(r.notes).toEqual([])
  })
  it('follows the options', () => {
    expect(shrink(icon, { ...SVG_DEFAULTS, keepIds: true }).svg).toContain('id="a"')
    expect(shrink(icon, { ...SVG_DEFAULTS, fluid: true }).svg).not.toContain('width=')
    expect(shrink(icon, { ...SVG_DEFAULTS, precision: 0 }).svg).not.toMatch(/ d="[^"]*\./)
  })
  it('adds a missing xmlns', () => {
    const r = shrink('<svg viewBox="0 0 1 1"><path d="M0 0h1v1z"/></svg>', SVG_DEFAULTS)
    expect(r.svg).toContain('xmlns="http://www.w3.org/2000/svg"')
    expect(r.notes[0]).toMatch(/xmlns/)
  })
  it('points out scripts and removes them when asked', () => {
    const bad = '<svg xmlns="http://www.w3.org/2000/svg" onload="x()"><script>alert(1)</script><path d="M0 0h1v1z"/></svg>'
    expect(shrink(bad, SVG_DEFAULTS).notes[0]).toMatch(/script/)
    expect(shrink(bad, { ...SVG_DEFAULTS, noScripts: true }).svg).not.toMatch(/script|onload/)
  })
  it('explains what is broken', () => {
    expect(() => shrink('hello', SVG_DEFAULTS)).toThrow(SvgError)
    expect(() => shrink('<svg xmlns="http://www.w3.org/2000/svg">\n<g></svg>', SVG_DEFAULTS)).toThrow(/^Line 2, column \d+: /)
  })
  it('escapes a data address', () => expect(dataUri('<svg fill="#f00"/>')).toBe(`url("data:image/svg+xml,%3Csvg fill='%23f00'/%3E")`))
})
