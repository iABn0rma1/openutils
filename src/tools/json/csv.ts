import { minify, type Node } from './parse'

export interface Table {
  columns: string[]
  rows: string[][]
}

const isTable = (n: Node) => n.type === 'array' && n.items.some((x) => x.type === 'object')

/** Text for one cell: strings are unquoted, null is empty, arrays stay as JSON. */
function cell(n: Node): string {
  if (n.type === 'string') return JSON.parse(n.raw)
  if (n.type === 'null') return ''
  if (n.type === 'object' || n.type === 'array') return minify(n)
  return n.raw
}

/**
 * One row per array item, with nested objects flattened to dotted columns.
 * An object that holds exactly one list of objects, at any depth, uses that list.
 */
export function toTable(root: Node): Table {
  const lists: Node[] = []
  const search = (n: Node) => {
    if (isTable(n)) lists.push(n)
    else if (n.type === 'object') n.members.forEach((m) => search(m.value))
  }
  search(root)
  const source = lists.length === 1 ? lists[0] : root
  const items = source.type === 'array' ? source.items : [source]
  const columns = new Map<string, number>()
  const rows = items.map((item) => {
    const row: string[] = []
    const put = (name: string, text: string) => {
      let at = columns.get(name)
      if (at === undefined) columns.set(name, (at = columns.size))
      row[at] = text
    }
    const walk = (n: Node, prefix: string) => {
      if (n.type === 'object' && n.members.length)
        for (const m of n.members) walk(m.value, prefix ? `${prefix}.${m.key}` : m.key)
      else if (n.type !== 'object' || prefix) put(prefix || 'value', cell(n))
    }
    walk(item, '')
    return row
  })
  const width = columns.size
  return { columns: [...columns.keys()], rows: rows.map((r) => Array.from({ length: width }, (_, i) => r[i] ?? '')) }
}

export function toCsv(table: Table, delimiter = ','): string {
  const quote = (s: string) =>
    s.includes(delimiter) || /["\r\n]|^\s|\s$/.test(s) ? `"${s.replaceAll('"', '""')}"` : s
  return [table.columns, ...table.rows].map((r) => r.map(quote).join(delimiter)).join('\r\n')
}
