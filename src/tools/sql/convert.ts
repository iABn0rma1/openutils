import { isCode, tokenize, type Dialect, type Token } from './tokens'

export interface Conversion {
  sql: string
  /** What was changed. */
  changes: string[]
  /** Syntax that was found but left for the reader to convert. */
  todo: string[]
}

export const DIALECTS: [Dialect, string][] = [
  ['postgresql', 'PostgreSQL'], ['mysql', 'MySQL'], ['sqlite', 'SQLite'], ['transactsql', 'SQL Server'],
]
const nameOf = (d: Dialect) => DIALECTS.find(([k]) => k === d)![1]

const quote: Record<Dialect, (s: string) => string> = {
  postgresql: (s) => `"${s.replaceAll('"', '""')}"`,
  sqlite: (s) => `"${s.replaceAll('"', '""')}"`,
  mysql: (s) => `\`${s.replaceAll('`', '``')}\``,
  transactsql: (s) => `[${s.replaceAll(']', ']]')}]`,
}

/** Functions that differ only by name. The source name maps to the target's name. */
const FUNCTIONS: { names: string[]; to: Partial<Record<Dialect, string>> }[] = [
  { names: ['IFNULL', 'ISNULL', 'NVL'], to: { postgresql: 'COALESCE', mysql: 'COALESCE', sqlite: 'COALESCE', transactsql: 'COALESCE' } },
  { names: ['LEN', 'LENGTH', 'CHAR_LENGTH'], to: { postgresql: 'LENGTH', mysql: 'CHAR_LENGTH', sqlite: 'LENGTH', transactsql: 'LEN' } },
  { names: ['RAND', 'RANDOM'], to: {} },
]
const NOW = new Set(['NOW', 'GETDATE', 'CURDATE', 'SYSDATETIME'])
const SET_OPS = new Set(['UNION', 'INTERSECT', 'EXCEPT'])

/** Patterns that have no safe one-to-one swap. `in` is where each one is native. */
const MANUAL: { test: (t: Token, next?: Token) => boolean; in: Dialect[]; say: string }[] = [
  { test: (t) => t.text === '::', in: ['postgresql'], say: 'value::type casts. Write CAST(value AS type).' },
  { test: (t) => t.text === '||', in: ['postgresql', 'sqlite'], say: '|| to join text. Use CONCAT(a, b).' },
  { test: (t, n) => t.value === 'DISTINCT' && n?.value === 'ON', in: ['postgresql'], say: 'DISTINCT ON. Use ROW_NUMBER() in a subquery.' },
  { test: (t, n) => /^(DATE_ADD|DATE_SUB|DATE_FORMAT|STR_TO_DATE|UNIX_TIMESTAMP|TIMESTAMPDIFF)$/.test(t.value) && n?.text === '(', in: ['mysql'], say: 'MySQL date functions.' },
  { test: (t, n) => /^(DATEADD|DATEDIFF|DATEPART|CONVERT|FORMAT)$/.test(t.value) && n?.text === '(', in: ['transactsql'], say: 'SQL Server date and format functions.' },
  { test: (t, n) => /^(DATE_TRUNC|TO_CHAR|TO_DATE|TO_TIMESTAMP|AGE|GENERATE_SERIES)$/.test(t.value) && n?.text === '(', in: ['postgresql'], say: 'PostgreSQL date and formatting functions.' },
  { test: (t, n) => /^(STRFTIME|JULIANDAY)$/.test(t.value) && n?.text === '(', in: ['sqlite'], say: 'SQLite date functions.' },
  { test: (t) => t.value === 'INTERVAL', in: ['postgresql', 'mysql'], say: 'INTERVAL arithmetic. The syntax differs in every database.' },
  { test: (t, n) => t.value === 'GROUP_CONCAT' && n?.text === '(', in: ['mysql', 'sqlite'], say: 'GROUP_CONCAT. Use STRING_AGG(value, separator).' },
  { test: (t, n) => t.value === 'STRING_AGG' && n?.text === '(', in: ['postgresql', 'transactsql'], say: 'STRING_AGG. Use GROUP_CONCAT.' },
  { test: (t, n) => t.value === 'ON' && n?.value === 'CONFLICT', in: ['postgresql', 'sqlite'], say: 'ON CONFLICT. MySQL has ON DUPLICATE KEY UPDATE and SQL Server has MERGE.' },
  { test: (t, n) => t.value === 'ON' && n?.value === 'DUPLICATE', in: ['mysql'], say: 'ON DUPLICATE KEY UPDATE. PostgreSQL and SQLite have ON CONFLICT and SQL Server has MERGE.' },
  { test: (t) => t.value === 'RETURNING', in: ['postgresql', 'sqlite'], say: 'RETURNING. SQL Server has OUTPUT and MySQL has LAST_INSERT_ID().' },
  { test: (t) => /^(AUTO_INCREMENT|AUTOINCREMENT|IDENTITY|SERIAL|BIGSERIAL)$/.test(t.value), in: [], say: 'automatic ID columns. Each database declares these differently.' },
  { test: (t) => /^(->|->>)$/.test(t.text), in: ['postgresql', 'mysql', 'sqlite'], say: 'JSON operators. Use JSON_VALUE.' },
  { test: (t, n) => /^(CROSS|OUTER)$/.test(t.value) && n?.value === 'APPLY', in: ['transactsql'], say: 'APPLY. Use a LATERAL join where it is supported.' },
  { test: (t) => t.value === 'NOLOCK', in: ['transactsql'], say: 'the NOLOCK hint. Remove it.' },
  { test: (t, n) => /^(RAND|RANDOM|NEWID)$/.test(t.value) && n?.text === '(', in: [], say: 'random functions. Their names and ranges differ.' },
]

export function convert(sql: string, from: Dialect, to: Dialect): Conversion {
  if (from === to) return { sql, changes: [], todo: [] }
  const tokens = tokenize(sql, from)
  const changes = new Set<string>()
  const todo = new Set<string>()
  const nextCode = (i: number) => {
    for (let k = i + 1; k < tokens.length; k++) if (isCode(tokens[k])) return k
    return -1
  }

  tokens.forEach((t, i) => {
    if (!isCode(t)) {
      if (t.kind === 'comment' && t.text[0] === '#' && from === 'mysql') t.text = `--${t.text.slice(1)}`
      return
    }
    const n = tokens[nextCode(i)]
    for (const m of MANUAL) if (!m.in.includes(to) && m.test(t, n)) todo.add(m.say)

    if (t.kind === 'quoted') {
      const text = quote[to](t.value)
      if (text !== t.text) changes.add(`Quoted names the way ${nameOf(to)} does`)
      t.text = text
    } else if (t.kind === 'string') {
      if (from === 'mysql' && t.text[0] === '"') {
        t.text = `'${t.text.slice(1, -1).replaceAll('""', '"').replaceAll('\\"', '"').replaceAll("'", "''")}'`
        changes.add('Changed double-quoted text to single quotes')
      }
      if (from === 'mysql' && t.text.includes('\\')) todo.add('backslash escapes in text. Other databases treat a backslash as a normal character.')
    } else if (t.kind === 'word') {
      const call = n?.text === '('
      if (call && NOW.has(t.value)) {
        const open = nextCode(i)
        const close = nextCode(open)
        if (tokens[close]?.text === ')') {
          const target = t.value === 'CURDATE' ? 'CURRENT_DATE' : 'CURRENT_TIMESTAMP'
          if (target === 'CURRENT_DATE' && to === 'transactsql') return void todo.add('CURDATE(). Use CAST(GETDATE() AS date).')
          t.text = target
          for (let k = i + 1; k <= close; k++) tokens[k].text = ''
          changes.add(`Changed ${t.value}() to ${target}`)
        }
      } else if (call) {
        const target = FUNCTIONS.find((f) => f.names.includes(t.value))?.to[to]
        // MySQL has ISNULL(x), which means something else, so it is not a match there.
        if (target && target !== t.value && !(from === 'mysql' && t.value === 'ISNULL')) {
          changes.add(`Changed ${t.value} to ${target}`)
          t.text = target
        }
      } else if (to === 'transactsql' && (t.value === 'TRUE' || t.value === 'FALSE')) {
        t.text = t.value === 'TRUE' ? '1' : '0'
        changes.add('Changed TRUE and FALSE to 1 and 0')
      }
      if (t.value === 'ILIKE' && to !== 'postgresql') {
        t.text = 'LIKE'
        changes.add('Changed ILIKE to LIKE, which usually ignores case here. Check your column collation')
      }
    }
  })

  limits(tokens, from, to, changes, todo)
  return { sql: tokens.map((t) => t.text).join(''), changes: [...changes], todo: [...todo] }
}

interface Scope {
  select: number
  setOp: boolean
  order: boolean
  top?: { at: number; end: number; count: string }
  limit?: { at: number; end: number; count: string; offset?: string }
}

/** Moves row limits between TOP, LIMIT and OFFSET ... FETCH, one subquery at a time. */
function limits(tokens: Token[], from: Dialect, to: Dialect, changes: Set<string>, todo: Set<string>) {
  const code = tokens.map((t, i) => [t, i] as const).filter(([t]) => isCode(t) && t.text !== '')
  const fresh = (): Scope => ({ select: -1, setOp: false, order: false })
  const stack: Scope[] = [fresh()]
  const simple = (t?: Token) => !!t && (t.kind === 'number' || t.kind === 'param')

  const finish = (s: Scope, end: number) => {
    // Put new text straight after the last visible token of this query.
    let last = end - 1
    while (last > 0 && (!isCode(tokens[last]) || tokens[last].text === '')) last--
    if (s.top) {
      if (s.setOp) return void todo.add('TOP next to UNION. Decide whether the limit is for one part or the whole result.')
      for (let i = s.top.at; i < s.top.end; i++) tokens[i].text = ''
      tokens[last].text += ` LIMIT ${s.top.count}`
      changes.add('Changed TOP to LIMIT')
    }
    if (s.limit && to === 'transactsql') {
      const { at, end: stop, count, offset } = s.limit
      for (let i = at; i < stop; i++) tokens[i].text = ''
      if (offset === undefined && !s.setOp && s.select >= 0) {
        tokens[s.select].text += ` TOP (${count})`
        // Drop the space left before the removed clause.
        if (tokens[at - 1]?.kind === 'space') tokens[at - 1].text = ''
        changes.add('Changed LIMIT to TOP')
      } else {
        tokens[at].text = `${s.order ? '' : 'ORDER BY (SELECT NULL) '}OFFSET ${offset ?? 0} ROWS FETCH NEXT ${count} ROWS ONLY`
        changes.add('Changed LIMIT to OFFSET ... FETCH')
        if (!s.order) todo.add('row order. SQL Server needs an ORDER BY here; a placeholder was added.')
      }
    } else if (s.limit?.offset !== undefined && from === 'mysql' && tokens[s.limit.at].value === 'LIMIT') {
      const { at, end: stop, count, offset } = s.limit
      if (tokens.slice(at, stop).some((t) => t.text === ',')) {
        for (let i = at; i < stop; i++) tokens[i].text = ''
        tokens[at].text = `LIMIT ${count} OFFSET ${offset}`
        changes.add('Changed LIMIT offset, count to LIMIT ... OFFSET')
      }
    }
  }

  for (let c = 0; c < code.length; c++) {
    const [t, i] = code[c]
    const s = stack[stack.length - 1]
    const peek = (n: number) => code[c + n]?.[0]
    const after = (n: number) => code[c + n - 1][1] + 1
    if (t.text === '(') stack.push(fresh())
    else if (t.text === ')') {
      if (stack.length > 1) finish(stack.pop()!, i)
    } else if (t.text === ';') {
      finish(stack[0], i)
      stack.length = 0
      stack.push(fresh())
    } else if (t.kind !== 'word') continue
    else if (t.value === 'SELECT') s.select = peek(1)?.value === 'DISTINCT' ? code[c + 1][1] : i
    else if (SET_OPS.has(t.value)) s.setOp = true
    else if (t.value === 'ORDER') s.order = true
    else if (t.value === 'TOP' && from === 'transactsql') {
      const paren = peek(1)?.text === '('
      const n = paren ? 3 : 1
      const count = peek(paren ? 2 : 1)
      if (!simple(count) || (paren && peek(3)?.text !== ')') || /^(PERCENT|WITH)$/.test(peek(n + 1)?.value ?? '')) {
        todo.add('TOP with a calculation, PERCENT or WITH TIES.')
        continue
      }
      // Include the space after TOP so no gap is left.
      const end = code[c + n + 1]?.[1] ?? after(n + 1)
      s.top = { at: i, end, count: count!.text }
      c += n
    } else if (t.value === 'LIMIT') {
      if (!simple(peek(1))) {
        if (to === 'transactsql') todo.add('LIMIT with a calculation.')
        continue
      }
      const a = peek(1)!.text
      if (peek(2)?.text === ',' && simple(peek(3))) {
        s.limit = { at: i, end: after(4), count: peek(3)!.text, offset: a }
        c += 3
      } else if (peek(2)?.value === 'OFFSET' && simple(peek(3))) {
        s.limit = { at: i, end: after(4), count: a, offset: peek(3)!.text }
        c += 3
      } else s.limit = { at: i, end: after(2), count: a }
    } else if (t.value === 'FETCH' && from === 'transactsql') todo.add('OFFSET ... FETCH. Use LIMIT count OFFSET start.')
  }
  while (stack.length) finish(stack.pop()!, tokens.length)
}
