import { isCode, tokenize, type Dialect, type Token } from './tokens'

export interface Step {
  title: string
  detail: string
}
export interface Explanation {
  steps: Step[]
  warnings: string[]
}

type Part = { name: string; tokens: Token[] }

const STARTS = new Set(['WITH', 'SELECT', 'FROM', 'WHERE', 'GROUP', 'HAVING', 'ORDER', 'LIMIT', 'OFFSET', 'UNION', 'INTERSECT', 'EXCEPT', 'INSERT', 'UPDATE', 'DELETE', 'SET', 'VALUES', 'WINDOW', 'RETURNING', 'CREATE', 'DROP', 'ALTER'])
const JOIN_WORDS = new Set(['LEFT', 'RIGHT', 'FULL', 'INNER', 'OUTER', 'CROSS', 'NATURAL', 'JOIN'])

const NO_SPACE_BEFORE = new Set([',', ')', '.', ';', '::'])
const NO_SPACE_AFTER = new Set(['(', '.', '::'])
function text(tokens: Token[]): string {
  let out = ''
  tokens.forEach((t, i) => {
    const prev = tokens[i - 1]
    const call = t.text === '(' && prev?.kind === 'word' && !/^(AND|OR|NOT|IN|ON|AS|EXISTS|OVER|BY|FROM|JOIN|SELECT|WHERE|ANY|ALL)$/.test(prev.value)
    if (prev && !call && !NO_SPACE_BEFORE.has(t.text) && !NO_SPACE_AFTER.has(prev.text)) out += ' '
    out += t.text
  })
  return out
}

/** Splits a statement at its own clauses, leaving subqueries whole. */
function clauses(tokens: Token[]): Part[] {
  const parts: Part[] = []
  let depth = 0
  tokens.forEach((t, i) => {
    if (t.text === '(') depth++
    if (t.text === ')') depth--
    const prev = tokens[i - 1]?.value
    const join = JOIN_WORDS.has(t.value) && !JOIN_WORDS.has(prev ?? '') && tokens[i + 1]?.text !== '('
    const starts = STARTS.has(t.value) && !(t.value === 'FROM' && prev === 'DELETE') && !(t.value === 'UPDATE' && prev === 'DO') && !(t.value === 'SET' && !parts.length)
    if (depth === 0 && t.kind === 'word' && (starts || join)) parts.push({ name: join ? 'JOIN' : t.value, tokens: [t] })
    else if (parts.length) parts[parts.length - 1].tokens.push(t)
  })
  return parts
}

function split(tokens: Token[], by: string): Token[][] {
  const out: Token[][] = [[]]
  let depth = 0
  for (const t of tokens) {
    if (t.text === '(') depth++
    if (t.text === ')') depth--
    if (depth === 0 && t.value === by) out.push([])
    else out[out.length - 1].push(t)
  }
  return out.filter((x) => x.length)
}

const plural = (n: number, s: string) => `${n} ${s}${n === 1 ? '' : 's'}`

/** Explains one statement in the order a database works through it. */
export function explainSql(sql: string, dialect: Dialect): Explanation | null {
  const all = tokenize(sql, dialect).filter(isCode)
  const end = all.findIndex((t) => t.text === ';')
  const tokens = end < 0 ? all : all.slice(0, end)
  const parts = clauses(tokens)
  if (!parts.length) return null
  const warnings: string[] = []
  const more = end >= 0 && end < all.length - 1
  if (more) warnings.push('Only the first statement is explained.')

  const get = (name: string) => parts.find((p) => p.name === name)
  const body = (p: Part, skip = 1) => p.tokens.slice(skip)
  const steps: Step[] = []
  const add = (title: string, detail: string) => steps.push({ title, detail })

  tokens.forEach((t, i) => {
    const n = tokens[i + 1]
    if (/^(=|<>|!=)$/.test(t.text) && n?.value === 'NULL' && !(get('SET') && !get('WHERE'))) {
      const inSet = get('SET')?.tokens.includes(t)
      if (!inSet) warnings.push(`${t.text} NULL is never true. Use ${t.text === '=' ? 'IS NULL' : 'IS NOT NULL'}.`)
    }
    if (t.value === 'NOT' && n?.value === 'IN' && tokens[i + 3]?.value === 'SELECT')
      warnings.push('NOT IN returns no rows at all if the subquery contains a NULL. NOT EXISTS is safer.')
    if (t.value === 'LIKE' && n?.kind === 'string' && /^'%/.test(n.text)) warnings.push(`LIKE ${n.text} starts with %, so an ordinary index cannot help. This is slow on large tables.`)
  })

  const set = parts.filter((p) => /^(UNION|INTERSECT|EXCEPT)$/.test(p.name))
  const withPart = get('WITH')
  if (withPart) {
    const names = split(body(withPart, withPart.tokens[1]?.value === 'RECURSIVE' ? 2 : 1), ',').map((x) => x[0].text)
    add('Prepare named subqueries', `Builds ${names.join(', ')} first, for use in the main query.`)
  }

  const main = parts.find((p) => !['WITH'].includes(p.name))!
  if (['INSERT', 'UPDATE', 'DELETE'].includes(main.name)) {
    if (main.name === 'INSERT') {
      const into = body(main, main.tokens[1]?.value === 'INTO' ? 2 : 1)
      add('Add rows', `Inserts into ${text(into)}.`)
      const v = get('VALUES')
      if (v) add('Values', `${plural(split(body(v), ',').length, 'row')}: ${text(body(v))}`)
    } else if (main.name === 'UPDATE') {
      add('Update rows', `Changes ${text(body(main))}.`)
      const s = get('SET')
      if (s) for (const x of split(body(s), ',')) add('Set', text(x))
    } else add('Delete rows', `Removes rows from ${text(body(main, 2))}.`)
    const w = get('WHERE')
    if (w) add('Only where', text(body(w)))
    else if (main.name !== 'INSERT') warnings.unshift(`There is no WHERE, so this ${main.name === 'UPDATE' ? 'changes' : 'deletes'} every row in the table.`)
    return { steps, warnings: [...new Set(warnings)] }
  }
  if (main.name !== 'SELECT') return { steps: [{ title: 'Change the database structure', detail: text(tokens) }], warnings }

  // Everything up to the first UNION is one query; the rest is summed up at the end.
  const stop = set.length ? parts.indexOf(set[0]) : parts.length
  const scope = parts.slice(0, stop)
  const tail = parts.slice(stop)
  for (const p of scope) {
    if (p.name === 'FROM') {
      const list = split(body(p), ',')
      add('Read', text(body(p)))
      if (list.length > 1 && !scope.some((x) => x.name === 'WHERE')) warnings.push('Tables separated by commas with no WHERE produce every combination of rows.')
    }
    if (p.name === 'JOIN') {
      const words = p.tokens.map((t) => t.value)
      const at = words.indexOf('JOIN')
      const on = split(p.tokens.slice(at + 1), 'ON')
      const target = text(on[0] ?? [])
      const how = words.includes('CROSS') ? 'Pairs every row with every row of' : words.includes('FULL') ? 'Keeps all rows from both sides when joining' : words.includes('LEFT') ? 'Keeps every row so far, and adds matches from' : words.includes('RIGHT') ? 'Keeps every row from the table being joined,' : 'Keeps only rows with a match in'
      add('Join', `${how} ${target}${on[1] ? `, where ${text(on[1])}` : ''}.`)
      if (words.includes('LEFT') && on[0]) {
        const alias = on[0].at(-1)!.value.toLowerCase()
        const w = scope.find((x) => x.name === 'WHERE')?.tokens ?? []
        const hits = w.some((t, i) => t.value.toLowerCase() === alias && w[i + 1]?.text === '.' && w[i + 3] && w[i + 3].value !== 'IS')
        if (hits && !w.some((t) => /^(OR|COALESCE)$/.test(t.value))) warnings.push(`The WHERE filters on ${on[0].at(-1)!.text}, which removes unmatched rows and makes the LEFT JOIN act like an ordinary JOIN. Move that condition into ON to keep them.`)
      }
    }
  }
  const find = (n: string) => scope.find((p) => p.name === n)
  const w = find('WHERE')
  if (w) add('Filter rows', `Keeps rows where ${text(body(w))}.`)
  const g = find('GROUP')
  if (g) add('Group', `Combines rows that share the same ${text(body(g, 2))}.`)
  const h = find('HAVING')
  if (h) add('Filter groups', `Keeps groups where ${text(body(h))}.`)
  const sel = body(find('SELECT')!)
  const distinct = sel[0]?.value === 'DISTINCT'
  const cols = split(distinct ? sel.slice(1) : sel, ',').map(text)
  add('Return', cols.length === 1 && cols[0] === '*' ? 'Every column.' : `${plural(cols.length, 'column')}: ${cols.join(', ')}.`)
  if (cols.some((c) => c === '*' || c.endsWith('.*'))) warnings.push('SELECT * returns every column, and its result changes when the table does. Name the columns you need.')
  if (distinct) add('Remove duplicates', 'Keeps one copy of each identical row.')
  for (const s of set) add('Combine', { UNION: s.tokens[1]?.value === 'ALL' ? 'Adds the rows of the next query, keeping duplicates.' : 'Adds the rows of the next query and removes duplicates.', INTERSECT: 'Keeps rows that the next query also returns.', EXCEPT: 'Removes rows that the next query returns.' }[s.name]!)
  const last = (n: string) => find(n) ?? tail.find((p) => p.name === n)
  const o = last('ORDER')
  if (o) add('Sort', `By ${text(body(o, 2))}.`)
  const l = last('LIMIT')
  if (l) {
    const off = last('OFFSET')
    add('Limit', `Returns at most ${text(body(l))} rows${off ? `, after skipping ${text(body(off))}` : ''}.`)
    if (!o) warnings.push('LIMIT without ORDER BY can return different rows each time.')
  }
  return { steps, warnings: [...new Set(warnings)] }
}
