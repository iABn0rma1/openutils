import { useMemo } from 'react'
import type { TableInfo } from './engine'
import { isCode, tokenize, type Dialect } from './tokens'

/** The sample database, with the parts the current query touches lit up. */
export function Tables({ tables, sql, dialect }: { tables: TableInfo[]; sql: string; dialect: Dialect }) {
  const words = useMemo(() => new Set(tokenize(sql, dialect).filter(isCode).map((t) => t.text.replace(/^["'`[]|["'`\]]$/g, '').toLowerCase())), [sql, dialect])
  return (
    <ul aria-label="Sample database" className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4">
      {tables.map((t) => {
        const on = words.has(t.name.toLowerCase())
        return (
          <li key={t.name} className={`min-w-0 rounded-lg border-2 px-3 py-2.5 break-words sm:px-4 transition-colors duration-300 ${on ? 'border-[#ffe27a] bg-[#ffe27a] text-[#0c2b1c]' : 'border-white/25 text-(--stage-ink)'}`}>
            <p className="font-mono font-bold">{t.name}</p>
            <p className="mt-1 flex flex-wrap gap-x-2.5 font-mono text-[13px]">
              {t.columns.map((c) => <span key={c.name} className={on && words.has(c.name.toLowerCase()) ? 'font-bold underline decoration-2 underline-offset-2' : ''}>{c.name}</span>)}
            </p>
          </li>
        )
      })}
      {!tables.length && <li className="text-(--stage-ink)">Loading SQLite…</li>}
    </ul>
  )
}
