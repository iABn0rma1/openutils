import initSqlJs, { type Database } from 'sql.js'
import wasm from 'sql.js/dist/sql-wasm-browser.wasm?url'
import { serve } from '../../lib/timedWorker'
import { execute, type RunReport } from './engine'
import { sampleSql } from './sample'

export interface Request {
  sql: string
  reset?: boolean
}

let db: Database | undefined

serve<Request, RunReport>(async ({ sql, reset }) => {
  if (reset || !db) {
    const SQL = await initSqlJs({ locateFile: () => wasm })
    db?.close()
    db = new SQL.Database()
    db.exec(sampleSql())
  }
  return execute(db, sql)
})
