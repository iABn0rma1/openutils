export type Kind = 'space' | 'comment' | 'string' | 'quoted' | 'number' | 'word' | 'param' | 'op'
export interface Token {
  kind: Kind
  text: string
  /** Upper-case text for words, the bare name for quoted identifiers. */
  value: string
}
export type Dialect = 'postgresql' | 'mysql' | 'sqlite' | 'transactsql'

const RULES: [Kind, RegExp][] = [
  ['space', /\s+/y],
  ['comment', /--[^\n]*|\/\*[\s\S]*?(?:\*\/|$)/y],
  ['string', /(?:[NEBX])?'(?:[^']|'')*(?:'|$)/iy],
  ['string', /\$([A-Za-z_]*)\$[\s\S]*?\$\1\$/y],
  ['quoted', /"(?:[^"]|"")*"|`(?:[^`]|``)*`/y],
  ['number', /(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/iy],
  ['param', /\$\d+|:[A-Za-z_]\w*|@@?\w+|\?/y],
  ['word', /[\p{L}_#][\p{L}\p{N}_$#]*/uy],
  ['op', /::|\|\||<=>|->>|->|<=|>=|<>|!=|[\s\S]/y],
]

export function tokenize(sql: string, dialect: Dialect): Token[] {
  const out: Token[] = []
  let i = 0
  const push = (kind: Kind, text: string, value: string) => {
    out.push({ kind, text, value })
    i += text.length
  }
  while (i < sql.length) {
    // [name] is an identifier in SQL Server and SQLite, but an array index in PostgreSQL.
    if (sql[i] === '[' && (dialect === 'transactsql' || dialect === 'sqlite')) {
      const m = /\[((?:[^\]]|\]\])*)\]/y
      m.lastIndex = i
      const hit = m.exec(sql)
      if (hit) {
        push('quoted', hit[0], hit[1].replaceAll(']]', ']'))
        continue
      }
    }
    // MySQL allows backslash escapes in strings, double-quoted strings and # comments.
    if (dialect === 'mysql') {
      const m = /'(?:[^'\\]|\\[\s\S]|'')*(?:'|$)|"(?:[^"\\]|\\[\s\S]|"")*(?:"|$)|#[^\n]*/y
      m.lastIndex = i
      const hit = m.exec(sql)
      if (hit) {
        push(hit[0][0] === '#' ? 'comment' : 'string', hit[0], hit[0])
        continue
      }
    }
    for (const [kind, re] of RULES) {
      re.lastIndex = i
      const text = re.exec(sql)?.[0]
      if (!text) continue
      const q = text[0]
      push(kind, text, kind === 'word' ? text.toUpperCase() : kind === 'quoted' ? text.slice(1, -1).replaceAll(q + q, q) : text)
      break
    }
  }
  return out
}

export const isCode = (t: Token) => t.kind !== 'space' && t.kind !== 'comment'
