import { hex, lch } from '../design/color.js'

/** Small helpers for drawing without a browser, where text cannot be measured. */
export type Theme = 'dark' | 'light'
export const THEMES = {
  dark: { glow: '#46301f', bg: '#150e0a', edge: '#5a4332', ink: '#fbf3ea', soft: '#cdb9a6', accent: '#ffb547', wood: ['#452f1f', '#3a281b'], line: '#6d4d35', bark: '#8a6242', grain: '#5b402b', gap: '#2a1c12' },
  light: { glow: '#fffaf1', bg: '#f8ecd9', edge: '#d9bf9b', ink: '#2a1a0e', soft: '#6b523c', accent: '#8f4a00', wood: ['#f1dcbc', '#e9cfa8'], line: '#c39e6f', bark: '#80582f', grain: '#dcbd91', gap: '#fff6e6' },
}
const FONT = `-apple-system,BlinkMacSystemFont,'Segoe UI','Noto Sans',Helvetica,Arial,sans-serif`

// Characters XML does not allow would break the whole picture.
export const esc = (s: string) => s.replace(/[^\t\n\r\x20-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
/** Fonts cannot be measured here, so this is a careful guess in units of the font size. */
export const wide = (s: string) => [...s].reduce((n, c) => n + (c.codePointAt(0)! > 0x2e80 ? 1.05 : /[A-Zmw@%]/.test(c) ? 0.76 : /[ilj.,' ]/.test(c) ? 0.33 : 0.59), 0)
export function fit(s: string, size: number, least: number, room: number) {
  const px = Math.max(least, Math.min(size, room / wide(s)))
  let t = [...s]
  while (t.length > 1 && wide(t.join('')) * px > room) t = t.slice(0, -1)
  return { px: Math.round(px * 10) / 10, text: t.length < [...s].length ? `${t.slice(0, -1).join('').trimEnd()}…` : s }
}
/** Names a part of the picture after its repository, when the name is known. */
export const mark = (r: { name?: string }) => (r.name ? ` data-repo="${esc(r.name)}"` : '')
export const short = (n: number) => (n < 10_000 ? n.toLocaleString('en-US') : Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(n))
/** Same hue, dark enough to see on pale wood. */
export const onPale = (c: string) => {
  const o = lch(c)
  return o.l <= 0.58 ? c : hex({ ...o, l: 0.58 })
}
export const longDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

export const wrap = (w: number, h: number, title: string, body: string, css = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(title)}" font-family="${FONT}"><title>${esc(title)}</title>${css && `<style>${css}</style>`}${body}</svg>`

