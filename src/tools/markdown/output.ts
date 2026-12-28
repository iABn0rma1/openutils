import css from './paper.css?raw'
import { packFonts } from '../../lib/fonts'
import { STYLES, type StyleId } from './styles'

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
${await packFonts(STYLES.find((s) => s.id === style)!.families).catch(() => '')}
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
