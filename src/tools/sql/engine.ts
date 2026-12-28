import type { Database } from 'sql.js'

export type Cell = string | number | null
export interface ResultSet {
  columns: string[]
  rows: Cell[][]
  /** True when the row limit was reached. */
  more: boolean
}
export interface TableInfo {
  name: string
  columns: { name: string; type: string }[]
}
export interface RunReport {
  sets: ResultSet[]
  /** Rows added, changed or removed. */
  changed: number
  tables: TableInfo[]
  ms: number
}

export const MAX_ROWS = 1000

export function execute(db: Database, sql: string): RunReport {
  const sets: ResultSet[] = []
  const start = performance.now()
  const before = Number(db.exec('SELECT total_changes()')[0].values[0][0])
  for (const st of db.iterateStatements(sql)) {
    const columns = st.getColumnNames()
    const rows: Cell[][] = []
    let more = false
    while (st.step()) {
      if (rows.length === MAX_ROWS) {
        more = true
        break
      }
      rows.push(st.get().map((v) => (v instanceof Uint8Array ? `[${v.length} bytes]` : (v as Cell))))
    }
    if (columns.length) sets.push({ columns, rows, more })
  }
  const changed = Number(db.exec('SELECT total_changes()')[0].values[0][0]) - before
  const ms = performance.now() - start
  return { sets, changed, tables: tables(db), ms }
}

function tables(db: Database): TableInfo[] {
  const found = db.exec("SELECT m.name, c.name, c.type FROM sqlite_master m, pragma_table_info(m.name) c WHERE m.type IN ('table','view') AND m.name NOT LIKE 'sqlite_%' ORDER BY m.rowid, c.cid")
  const out = new Map<string, TableInfo>()
  for (const [table, name, type] of found[0]?.values ?? []) {
    const key = String(table)
    if (!out.has(key)) out.set(key, { name: key, columns: [] })
    out.get(key)!.columns.push({ name: String(name), type: String(type) })
  }
  return [...out.values()]
}
