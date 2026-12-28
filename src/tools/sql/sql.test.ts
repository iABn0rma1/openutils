import initSqlJs, { type Database } from 'sql.js'
import { beforeAll, describe, expect, it } from 'vitest'
import { convert } from './convert'
import { execute, MAX_ROWS } from './engine'
import { explainSql } from './explain'
import { QUERIES, sampleSql } from './sample'
import { tokenize, type Dialect } from './tokens'

let db: Database
beforeAll(async () => {
  db = new (await initSqlJs()).Database()
  db.exec(sampleSql())
})

describe('tokenize', () => {
  it('never loses a character', () => {
    const src = `SELECT "a""b", [c d], \`e\`, 'it''s', N'x', 1.5e3, $1, :p, @v, a::int, é /* c */ -- end\nFROM t # x\n WHERE 'open`
    for (const d of ['postgresql', 'mysql', 'sqlite', 'transactsql'] as Dialect[]) expect(tokenize(src, d).map((t) => t.text).join('')).toBe(src)
  })
})

describe('convert', () => {
  const c = (sql: string, from: Dialect, to: Dialect) => convert(sql, from, to).sql
  it.each<[string, Dialect, Dialect, string]>([
    ['SELECT TOP 5 [name] FROM users', 'transactsql', 'postgresql', 'SELECT "name" FROM users LIMIT 5'],
    ['SELECT DISTINCT TOP (5) a FROM t ORDER BY a;', 'transactsql', 'mysql', 'SELECT DISTINCT a FROM t ORDER BY a LIMIT 5;'],
    ['SELECT * FROM (SELECT TOP 3 a FROM t) x', 'transactsql', 'sqlite', 'SELECT * FROM (SELECT a FROM t LIMIT 3) x'],
    ['SELECT "a" FROM t ORDER BY a LIMIT 10', 'postgresql', 'transactsql', 'SELECT TOP (10) [a] FROM t ORDER BY a'],
    ['SELECT a FROM t ORDER BY a LIMIT 10 OFFSET 20', 'postgresql', 'transactsql', 'SELECT a FROM t ORDER BY a OFFSET 20 ROWS FETCH NEXT 10 ROWS ONLY'],
    ['SELECT a FROM t LIMIT 5, 10', 'mysql', 'postgresql', 'SELECT a FROM t LIMIT 10 OFFSET 5'],
    ['SELECT `a` FROM t WHERE b = "it\'s"', 'mysql', 'postgresql', 'SELECT "a" FROM t WHERE b = \'it\'\'s\''],
    ['SELECT IFNULL(a, 0), NOW() FROM t', 'mysql', 'transactsql', 'SELECT COALESCE(a, 0), CURRENT_TIMESTAMP FROM t'],
    ['SELECT a[1] FROM t WHERE ok = TRUE', 'postgresql', 'transactsql', 'SELECT a[1] FROM t WHERE ok = 1'],
    ["SELECT 'LIMIT 5' -- LIMIT 5", 'postgresql', 'transactsql', "SELECT 'LIMIT 5' -- LIMIT 5"],
    ['SELECT a FROM t LIMIT 1; SELECT b FROM u LIMIT 2', 'sqlite', 'transactsql', 'SELECT TOP (1) a FROM t; SELECT TOP (2) b FROM u'],
    ['SELECT a FROM t UNION SELECT b FROM u ORDER BY 1 LIMIT 3', 'sqlite', 'transactsql', 'SELECT a FROM t UNION SELECT b FROM u ORDER BY 1 OFFSET 0 ROWS FETCH NEXT 3 ROWS ONLY'],
  ])('%s (%s to %s)', (sql, from, to, want) => expect(c(sql, from, to)).toBe(want))
  it('lists what it could not convert', () => {
    expect(convert("SELECT a::int, b || 'x' FROM t", 'postgresql', 'mysql').todo).toHaveLength(2)
    expect(convert('SELECT TOP 5 PERCENT a FROM t', 'transactsql', 'mysql')).toMatchObject({ sql: 'SELECT TOP 5 PERCENT a FROM t', todo: [expect.stringContaining('PERCENT')] })
  })
  it('gives runnable SQLite', () => {
    const { sql } = convert('SELECT TOP 2 [name], LEN(name) AS n FROM customers ORDER BY id', 'transactsql', 'sqlite')
    expect(execute(db, sql).sets[0].rows).toEqual([['Amara Obi', 9], ['Jonas Weber', 11]])
  })
})

describe('explain', () => {
  const e = (s: string) => explainSql(s, 'postgresql')!
  it('describes each sample query without warnings', () => {
    for (const [name, sql] of QUERIES) expect(e(sql).warnings, name).toEqual([])
    expect(e(QUERIES[0][1]).steps.map((s) => s.title)).toEqual(['Read', 'Join', 'Join', 'Join', 'Filter rows', 'Group', 'Return', 'Sort', 'Limit'])
  })
  it('catches costly mistakes', () => {
    const w = (s: string) => e(s).warnings.join(' ')
    expect(w('DELETE FROM users')).toContain('every row')
    expect(w('UPDATE users SET a = NULL')).toContain('every row')
    expect(w('UPDATE users SET a = NULL')).not.toContain('IS NULL')
    expect(w('SELECT a FROM t WHERE b = NULL')).toContain('IS NULL')
    expect(w('SELECT a FROM t WHERE b NOT IN (SELECT c FROM u)')).toContain('NOT EXISTS')
    expect(w("SELECT a FROM t LEFT JOIN u ON u.id = t.id WHERE u.x = 1")).toContain('LEFT JOIN')
    expect(w('SELECT * FROM t LIMIT 1')).toContain('ORDER BY')
  })
  it('keeps subqueries whole', () => expect(e('SELECT a FROM t WHERE b IN (SELECT c FROM u WHERE d = 1)').steps.map((s) => s.title)).toEqual(['Read', 'Filter rows', 'Return']))
})

describe('execute', () => {
  it('runs every sample query', () => {
    for (const [name, sql] of QUERIES) expect(execute(db, sql).sets[0].rows.length, name).toBeGreaterThan(0)
    expect(execute(db, QUERIES[1][1]).sets[0].rows).toEqual([['Aisha Khan', 'Lahore'], ['Erik Lind', 'Malmö']])
  })
  it('limits rows, so endless queries still return', () => {
    const r = execute(db, 'WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n) SELECT i FROM n')
    expect(r.sets[0]).toMatchObject({ more: true })
    expect(r.sets[0].rows).toHaveLength(MAX_ROWS)
  })
  it('counts changes and lists new tables', () => {
    const r = execute(db, "CREATE TABLE z (a TEXT); INSERT INTO z VALUES ('x'), ('y'); SELECT * FROM z;")
    expect(r.changed).toBe(2)
    expect(r.tables.at(-1)).toEqual({ name: 'z', columns: [{ name: 'a', type: 'TEXT' }] })
    expect(execute(db, 'SELECT 1').changed).toBe(0)
  })
  it('passes on SQLite errors', () => expect(() => execute(db, 'SELECT nope FROM customers')).toThrow('no such column'))
})
