import css from './paper.css?raw'
import { STYLES, type StyleId } from './styles'

const base64 = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result).split(',')[1])
    r.onerror = () => reject(r.error)
    r.readAsDataURL(blob)
  })

/** The fonts a style uses, packed into CSS. Only alphabets that the page has loaded are included. */
async function fonts(style: StyleId): Promise<string> {
  const wanted = STYLES.find((s) => s.id === style)!.families
  const loaded = [...document.fonts].filter((f) => f.status === 'loaded')
  const rules = [...document.styleSheets].flatMap((s) => {
    try {
      return [...s.cssRules]
    } catch {
      return []
    }
  })
  const bare = (s: string) => s.replace(/["']/g, '')
  const out = rules
    .filter((r): r is CSSFontFaceRule => r instanceof CSSFontFaceRule)
    .filter((r) => {
      const family = bare(r.style.getPropertyValue('font-family'))
      return wanted.includes(family) && loaded.some((f) =>
        bare(f.family) === family && f.style === (r.style.getPropertyValue('font-style') || 'normal') && f.weight === r.style.getPropertyValue('font-weight') &&
        f.unicodeRange.replace(/\s/g, '').toLowerCase() === (r.style.getPropertyValue('unicode-range') || 'U+0-10FFFF').replace(/\s/g, '').toLowerCase())
    })
    .map(async (r) => {
      const src = r.style.getPropertyValue('src')
      const url = /url\(["']?([^"')]+\.woff2)["']?\)/.exec(src)?.[1]
      if (!url) return ''
      const res = await fetch(new URL(url, r.parentStyleSheet?.href ?? location.href))
      if (!res.ok) return ''
      return r.cssText.replace(/src:[^;]+;/, `src: url(data:font/woff2;base64,${await base64(await res.blob())}) format("woff2");`)
    })
  return (await Promise.all(out)).join('\n')
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')

/** A copy of the page without the parts that only work in the studio. */
function copy(paper: HTMLElement): HTMLElement {
  const c = paper.cloneNode(true) as HTMLElement
  c.className = c.className.split(' ').filter((n) => n.startsWith('paper')).join(' ')
  c.removeAttribute('style')
  c.querySelectorAll('input').forEach((i) => i.setAttribute('inert', ''))
  c.querySelectorAll('.block').forEach((b) => {
    b.removeAttribute('data-line')
    b.removeAttribute('data-index')
  })
  return c
}

/** One file that looks the same anywhere, with its styles, fonts and diagrams inside. */
export async function standalone(paper: HTMLElement, title: string, style: StyleId): Promise<string> {
  return `<!doctype html>
<html lang="${document.documentElement.lang || 'en'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<style>
${await fonts(style).catch(() => '')}
*, ::before, ::after { box-sizing: border-box; }
body { margin: 0; }
.paper { min-height: 100vh; padding: clamp(1.5rem, 6vw, 5rem) max(1.25rem, calc(50vw - 23rem)); }
${css}
</style>
</head>
<body>
${copy(paper).outerHTML}
</body>
</html>
`
}

/** Shows only the finished page to the printer. Returns a function that undoes it. */
export function stagePrint(paper: HTMLElement, title: string): () => void {
  const before = document.title
  const box = document.createElement('div')
  box.id = 'print'
  // The backdrop repeats on every sheet, and the empty head and foot rows leave
  // a margin on each one, so coloured pages reach the edge of the paper.
  const back = document.createElement('div')
  back.className = `${paper.className.split(' ').filter((n) => n.startsWith('paper')).join(' ')} print-back`
  const table = document.createElement('table')
  table.innerHTML = '<thead><tr><td></td></tr></thead><tbody><tr><td></td></tr></tbody><tfoot><tr><td></td></tr></tfoot>'
  table.tBodies[0].rows[0].cells[0].append(copy(paper))
  box.append(back, table)
  // First in the page, so diagram references resolve to the visible copy.
  document.body.prepend(box)
  // Browsers suggest the title as the file name.
  document.title = title
  return () => {
    box.remove()
    document.title = before
  }
}
