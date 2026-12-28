export type Align = '' | 'left' | 'center' | 'right'

const clean = (s: string) => s.trim().replace(/\r?\n/g, '<br>').replace(/\|/g, '\\|')
const width = (s: string) => [...s].length

/** The first row is the header. Columns are padded so the source is readable too. */
export function buildTable(cells: string[][], align: Align[]): string {
  const cols = Math.max(...cells.map((r) => r.length))
  const rows = cells.map((r) => Array.from({ length: cols }, (_, i) => clean(r[i] ?? '')))
  const size = Array.from({ length: cols }, (_, i) => Math.max(3, ...rows.map((r) => width(r[i]))))
  const line = (r: string[]) => `| ${r.map((c, i) => c + ' '.repeat(size[i] - width(c))).join(' | ')} |`
  const rule = size.map((n, i) => {
    const a = align[i]
    return a === 'center' ? `:${'-'.repeat(n - 2)}:` : a === 'right' ? `${'-'.repeat(n - 1)}:` : a === 'left' ? `:${'-'.repeat(n - 1)}` : '-'.repeat(n)
  })
  return [line(rows[0]), `| ${rule.join(' | ')} |`, ...rows.slice(1).map(line)].join('\n')
}

/** Reads cells copied from a spreadsheet. Null when the text is not a grid. */
export function parseGrid(text: string): string[][] | null {
  const s = text.replace(/\r\n?/g, '\n').replace(/\n$/, '')
  if (!s.includes('\t') && !s.includes('\n')) return null
  const rows: string[][] = [[]]
  let cell = ''
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '"' && cell === '') {
      // Spreadsheets quote cells that hold tabs or line breaks.
      const m = /^"((?:[^"]|"")*)"(?=[\t\n]|$)/.exec(s.slice(i))
      if (m) {
        cell = m[1].replaceAll('""', '"')
        i += m[0].length - 1
        continue
      }
    }
    if (s[i] === '\t' || s[i] === '\n') {
      rows[rows.length - 1].push(cell)
      cell = ''
      if (s[i] === '\n') rows.push([])
    } else cell += s[i]
  }
  rows[rows.length - 1].push(cell)
  return rows
}
