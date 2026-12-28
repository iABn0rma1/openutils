import { base64, packFonts } from '../../lib/fonts'
import { FONT, PAPERS } from './Drawing'
import { CREDIT } from './official'
import { bounds, type Diagram } from './model'

const NS = 'http://www.w3.org/2000/svg'
const PAD = 40

/** The drawing on the page as a file of its own, with the controls taken out and the font put in. */
export async function toSvg(svg: SVGSVGElement, d: Diagram): Promise<{ text: string; w: number; h: number }> {
  const b = bounds(d)
  const box = { x: b.x - PAD, y: b.y - PAD, w: b.w + PAD * 2, h: b.h + PAD * 2 }
  const copy = svg.cloneNode(true) as SVGSVGElement
  copy.querySelectorAll('[data-ui]').forEach((e) => e.remove())
  copy.querySelectorAll('*').forEach((e) => {
    for (const a of [...e.attributes]) if (/^(class|style|tabindex|role|aria-.*|data-.*|pointer-events)$/.test(a.name)) e.removeAttribute(a.name)
  })
  for (const a of [...copy.attributes]) copy.removeAttribute(a.name)
  copy.setAttribute('xmlns', NS)
  copy.setAttribute('viewBox', `${box.x} ${box.y} ${box.w} ${box.h}`)
  copy.setAttribute('width', String(box.w))
  copy.setAttribute('height', String(box.h))
  copy.setAttribute('font-family', FONT)
  // A saved picture has to work anywhere, so the icons go into the file itself.
  const icons = [...copy.querySelectorAll('image')]
  const packed = new Map(await Promise.all([...new Set(icons.map((e) => e.getAttribute('href')!))].map(async (href) => {
    const res = await fetch(href)
    if (!res.ok) throw new Error(`An icon did not load (${res.status})`)
    return [href, `data:image/png;base64,${await base64(await res.blob())}`] as const
  })))
  icons.forEach((e) => e.setAttribute('href', packed.get(e.getAttribute('href')!)!))
  const add = (name: string, attrs: Record<string, string | number>, text = '') => {
    const e = document.createElementNS(NS, name)
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v))
    e.textContent = text
    return e
  }
  const fonts = await packFonts(['Schibsted Grotesk Variable']).catch(() => '')
  copy.prepend(add('title', {}, d.title), ...(icons.length ? [add('metadata', {}, CREDIT)] : []), add('style', {}, fonts), add('rect', { x: box.x, y: box.y, width: box.w, height: box.h, fill: PAPERS[d.paper].paper }))
  return { text: new XMLSerializer().serializeToString(copy), w: box.w, h: box.h }
}

/** Twice the size it has on the page, or less if a browser could not hold a picture that big. */
export async function toPng(svg: SVGSVGElement, d: Diagram): Promise<Blob> {
  const { text, w, h } = await toSvg(svg, d)
  const url = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml' }))
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const scale = Math.min(2, 8000 / Math.max(w, h))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(w * scale)
    canvas.height = Math.round(h * scale)
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
    return await new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error('empty'))), 'image/png'))
  } finally {
    URL.revokeObjectURL(url)
  }
}
