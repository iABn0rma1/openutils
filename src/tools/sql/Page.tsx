import { useEffect, useMemo, useRef, useState } from 'react'
import { format as formatSql } from 'sql-formatter'
import { Editor } from '../../components/Editor'
import { ToolPage } from '../../components/Layout'
import { CopyButton, markUsed, Note, PanelHead, ShareButton, Tabs } from '../../components/ui'
import { download } from '../../lib/download'
import { useDebounced, useTour } from '../../lib/hooks'
import { readShare } from '../../lib/share'
import { CancelledError, TimedWorker, TimeoutError } from '../../lib/timedWorker'
import type { View } from '../../site'
import { toCsv } from '../json/csv'
import { convert, DIALECTS } from './convert'
import type { ResultSet, RunReport, TableInfo } from './engine'
import { explainSql } from './explain'
import { GUIDES, MESSY, ODD } from './guides'
import { QUERIES } from './sample'
import type { Dialect } from './tokens'
import { Tables } from './Tables'
import type { Request } from './worker'

const TABS = [['run', 'Run'], ['explain', 'Explain'], ['convert', 'Convert']] as const
type Tab = (typeof TABS)[number][0]
const TIMEOUT = 5000
const isDialect = (s?: string): s is Dialect => DIALECTS.some(([d]) => d === s)

function Results({ set, name }: { set: ResultSet; name: string }) {
  // Amounts get a bar behind them. IDs are numbers too, but their size means nothing.
  const most = set.columns.map((c, k) => (/(^|_)id$/i.test(c) || set.rows.length < 2 || !set.rows.every((r) => typeof r[k] === 'number' && (r[k] as number) >= 0) ? 0 : Math.max(...set.rows.map((r) => r[k] as number))))
  const bar = (k: number, v: unknown) => (most[k] ? { backgroundImage: 'linear-gradient(var(--wash), var(--wash))', backgroundRepeat: 'no-repeat', backgroundSize: `${((v as number) / most[k]) * 100}% 100%` } : undefined)
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
        <p className="text-sm text-soft">{set.more ? `First ${set.rows.length} rows` : set.rows.length === 1 ? '1 row' : `${set.rows.length} rows`}</p>
        <button type="button" className="btn" disabled={!set.rows.length} onClick={() => (download(`${name}.csv`, toCsv({ columns: set.columns, rows: set.rows.map((r) => r.map((v) => (v === null ? '' : String(v)))) }), 'text/csv'), markUsed())}>
          Download CSV
        </button>
      </div>
      <div className="max-h-96 overflow-auto border-y border-line">
        <table className="ledger w-full text-left font-mono text-[13px]">
          <thead className="sticky top-0 bg-sunk"><tr>{set.columns.map((c, i) => <th key={i} scope="col" className="px-3 py-2 whitespace-nowrap">{c}</th>)}</tr></thead>
          <tbody>
            {set.rows.map((r, i) => (
              <tr key={i} className="border-t border-line first:border-0" style={{ '--n': i } as React.CSSProperties}>
                {r.map((v, k) => <td key={k} style={bar(k, v)} className={`max-w-80 truncate px-3 py-1.5 ${typeof v === 'number' ? 'tabular-nums' : ''}`}>{v === null ? <span className="text-soft">NULL</span> : String(v)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default function SqlStudio({ view }: { view?: View }) {
  const converting = view?.start === 'convert'
  const [sql, setSql] = useState(converting ? ODD : view ? MESSY : QUERIES[0][1])
  const [dialect, setDialect] = useState<Dialect>(converting ? 'transactsql' : 'sqlite')
  const [target, setTarget] = useState<Dialect>('postgresql')
  const [tab, setTab] = useState<Tab>((view?.start as Tab) ?? 'run')
  const [upper, setUpper] = useState(true)
  const [report, setReport] = useState<RunReport | null>(null)
  const [plan, setPlan] = useState<string[] | null>(null)
  const [error, setError] = useState('')
  const [formatError, setFormatError] = useState('')
  const [busy, setBusy] = useState(false)
  const [tables, setTables] = useState<TableInfo[]>([])
  const runner = useRef<TimedWorker<Request, RunReport>>(null)

  const run = async (request: Request, asPlan = false) => {
    runner.current ??= new TimedWorker(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), TIMEOUT)
    setBusy(true)
    setError('')
    setPlan(null)
    try {
      const r = await runner.current.run(request)
      setTables(r.tables)
      if (asPlan) setPlan(r.sets[0]?.rows.map((x) => String(x[3])) ?? [])
      else setReport(request.sql ? r : null)
    } catch (e) {
      if (e instanceof CancelledError) return
      setReport(null)
      setError(e instanceof TimeoutError ? 'Stopped after 5 seconds. The sample database was reset, so changes you made are gone.' : (e as Error).message)
    }
    setBusy(false)
  }

  const tour = useTour(QUERIES.length, 3600, (i) => {
    const q = QUERIES[(i + 1) % QUERIES.length][1]
    setSql(q)
    run({ sql: q })
  })

  useEffect(() => {
    const s = readShare(['sql', 'dialect', 'target', 'tab'] as const)
    if (s?.sql) setSql(s.sql)
    if (isDialect(s?.dialect)) setDialect(s.dialect)
    if (isDialect(s?.target)) setTarget(s.target)
    if (TABS.some(([t]) => t === s?.tab)) setTab(s!.tab as Tab)
    // Shared queries are never run on their own; that only loads the table list. Our own example is safe to run.
    run({ sql: s || view ? '' : QUERIES[0][1] })
    if (!s && !view) tour.start()
    return () => {
      runner.current?.stop()
      runner.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const settled = useDebounced(sql)
  const explanation = useMemo(() => (tab === 'explain' ? explainSql(settled, dialect) : null), [tab, settled, dialect])
  const converted = useMemo(() => (tab === 'convert' ? convert(settled, dialect, target) : null), [tab, settled, dialect, target])
  const empty = !sql.trim()

  const doFormat = () => {
    try {
      setSql(formatSql(sql, { language: dialect, keywordCase: upper ? 'upper' : 'preserve', tabWidth: 2 }))
      setFormatError('')
    } catch (e) {
      const at = /line (\d+) column (\d+)/.exec((e as Error).message)
      setFormatError(`This could not be formatted as ${DIALECTS.find(([d]) => d === dialect)![1]}.${at ? ` The problem is near line ${at[1]}, column ${at[2]}.` : ''} Check the syntax, or choose the dialect it was written for.`)
    }
  }

  return (
    <ToolPage id="sql" view={view} headline="A real database. Nothing to install." demo={tour.on} docs={GUIDES[view?.path ?? ''] ?? <Docs />}>
      {(!view || tab === 'run') && <div className="mb-5"><Tables tables={tables} sql={settled} dialect={dialect} /></div>}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="min-w-0 space-y-4">
          <section className="panel" aria-label="Query">
            <PanelHead title="Query">
              <select className="field" aria-label="Load an example query" value="" onChange={(e) => (setSql(QUERIES[Number(e.target.value)][1]), setDialect('sqlite'))}>
                <option value="" disabled>Examples</option>
                {QUERIES.map(([n], i) => <option key={n} value={i}>{n}</option>)}
              </select>
              <CopyButton text={sql} disabled={empty} />
              <ShareButton state={() => ({ sql, dialect, target, tab })} />
            </PanelHead>
            <Editor value={sql} onChange={setSql} label="SQL query" language="sql" className="h-80" placeholder="Write or paste SQL" onSubmit={() => (setTab('run'), run({ sql }))} />
            <div className="flex flex-wrap items-center gap-3 border-t border-line p-3">
              <button type="button" className={view && !converting ? 'btn btn-main' : 'btn'} disabled={empty} onClick={doFormat}>Format</button>
              <label className="flex items-center gap-2 text-sm">
                Written for
                <select className="field" value={dialect} onChange={(e) => setDialect(e.target.value as Dialect)}>
                  {DIALECTS.map(([d, n]) => <option key={d} value={d}>{n}</option>)}
                </select>
              </label>
              <label className="flex min-h-9 items-center gap-2 text-sm">
                <input type="checkbox" className="size-4 accent-(--accent)" checked={upper} onChange={(e) => setUpper(e.target.checked)} />
                Upper-case keywords
              </label>
              <button type="button" className="btn ml-auto" disabled={busy} title="Puts the sample database back as it was" onClick={() => run({ sql: '', reset: true })}>Reset data</button>
            </div>
            {formatError && <div className="border-t border-line p-3"><Note tone="bad">{formatError}</Note></div>}
          </section>
        </div>

        <section className="panel min-w-0 self-start" aria-label="Result">
          <Tabs tabs={TABS} value={tab} onChange={setTab} label="SQL views" />
          {tab === 'run' && (
            <div>
              <div className="flex flex-wrap items-center gap-2 p-3">
                <button type="button" className="btn btn-main" disabled={busy || empty} onClick={() => run({ sql })}>Run query</button>
                <button type="button" className="btn" disabled={busy || empty} onClick={() => run({ sql: `EXPLAIN QUERY PLAN ${sql}` }, true)}>Show query plan</button>
                <p className="text-sm text-soft" role="status">
                  {busy ? 'Working…' : report ? `Finished in ${report.ms < 1 ? 'under 1' : Math.round(report.ms)} ms${report.changed ? `, ${report.changed} ${report.changed === 1 ? 'row' : 'rows'} changed` : ''}` : 'Runs as SQLite. Ctrl or ⌘ + Enter also works.'}
                </p>
              </div>
              {error && <div className="px-3 pb-3"><Note tone="bad"><strong>SQLite says:</strong> {error}</Note></div>}
              {plan && (
                <div className="border-t border-line p-3">
                  <h3 className="label mb-2">How SQLite will run it</h3>
                  <ol className="space-y-1 font-mono text-[13px]">{plan.map((p, i) => <li key={i}>{p}</li>)}</ol>
                  <p className="mt-3 text-sm text-soft">SCAN reads the whole table. SEARCH goes straight to matching rows using an index or key.</p>
                </div>
              )}
              {!plan && report?.sets.map((s, i) => <Results key={i} set={s} name={`result-${i + 1}`} />)}
              {!plan && report && !report.sets.length && <p className="px-3 pb-4 text-sm text-soft">The statement ran and returned no table.</p>}
            </div>
          )}
          {tab === 'explain' && (
            <div className="space-y-4 p-4">
              {explanation?.warnings.length ? <Note tone="warn"><ul className="space-y-1">{explanation.warnings.map((w) => <li key={w}>{w}</li>)}</ul></Note> : null}
              {explanation ? (
                <ol className="space-y-3">
                  {explanation.steps.map((s, i) => (
                    <li key={i} className="flex gap-3">
                      <span className="w-5 shrink-0 text-right text-soft tabular-nums">{i + 1}</span>
                      <div className="min-w-0"><h3 className="font-semibold">{s.title}</h3><p className="leading-relaxed break-words text-soft">{s.detail}</p></div>
                    </li>
                  ))}
                </ol>
              ) : <p className="text-sm text-soft">Write a query to see it explained.</p>}
              {explanation && <p className="text-sm text-soft">Steps are in logical order. The database may reorder them, as long as the result is the same.</p>}
            </div>
          )}
          {tab === 'convert' && converted && (
            <div>
              <div className="flex flex-wrap items-center gap-2 p-3">
                <label className="flex items-center gap-2 text-sm">
                  Convert to
                  <select className="field" value={target} onChange={(e) => setTarget(e.target.value as Dialect)}>
                    {DIALECTS.map(([d, n]) => <option key={d} value={d}>{n}</option>)}
                  </select>
                </label>
                <CopyButton text={converted.sql} label="Copy converted SQL" disabled={empty} />
              </div>
              {converted.todo.length > 0 && (
                <div className="px-3 pb-3">
                  <Note tone="warn"><strong>Convert these by hand:</strong><ul className="mt-1 list-disc space-y-1 pl-5">{converted.todo.map((t) => <li key={t}>{t}</li>)}</ul></Note>
                </div>
              )}
              <div className="border-y border-line"><Editor value={converted.sql} label="Converted SQL" language="sql" className="h-72" /></div>
              <div className="p-3 text-sm text-soft">
                {dialect === target ? <p>Both sides use the same dialect. Choose a different one to convert.</p>
                  : converted.changes.length ? <ul className="list-disc space-y-1 pl-5">{converted.changes.map((c) => <li key={c}>{c}</li>)}</ul>
                  : <p>Nothing needed changing.</p>}
              </div>
            </div>
          )}
        </section>
      </div>
    </ToolPage>
  )
}

function Docs() {
  return (
    <>
      <h2>A real database in your browser</h2>
      <p>
        Queries run on SQLite compiled to WebAssembly, inside this tab. You can create tables, insert rows and break things freely. Reloading the page
        or choosing Reset data brings the sample back. Results show up to 1,000 rows, and a query stops after 5 seconds.
      </p>
      <h2>Learn SQL by running it</h2>
      <p>
        Many people look for an SQL compiler, but SQL is run by a database, so what you need is an editor with a database behind it. That is what this is. Four queries to try, from first steps to
        useful:
      </p>
      <ul>
        <li>Read a table: <code>SELECT * FROM</code> and its name.</li>
        <li>Add <code>WHERE</code> to keep only some rows.</li>
        <li>Add <code>GROUP BY</code> with <code>COUNT(*)</code> to count them.</li>
        <li>Join a second table, and read the explanation to check that it does what you meant.</li>
      </ul>
      <p>It is also a safe query tester: a mistake costs you nothing but a reset. For work queries, use the <a href="/sql-formatter">SQL formatter</a>.</p>
      <h2>What dialect conversion covers</h2>
      <p>The converter handles the differences that have a safe one-to-one swap:</p>
      <ul>
        <li>Quoted names: <code>"name"</code>, <code>`name`</code> and <code>[name]</code>.</li>
        <li>Row limits: <code>TOP</code>, <code>LIMIT</code> and <code>OFFSET ... FETCH</code>, including inside subqueries.</li>
        <li>Common functions such as <code>IFNULL</code>, <code>LEN</code>, <code>NOW()</code> and <code>GETDATE()</code>.</li>
      </ul>
      <p>
        Date arithmetic, upserts, casts and other syntax without an exact match are listed for you to convert by hand, not guessed at. Column types and
        stored procedures are not checked, so test the result on your database.
      </p>
      <h2>Mistakes the explanation looks for</h2>
      <ul>
        <li><code>UPDATE</code> or <code>DELETE</code> without a <code>WHERE</code>.</li>
        <li><code>= NULL</code>, which never matches anything.</li>
        <li>A <code>LEFT JOIN</code> undone by a filter in <code>WHERE</code>.</li>
        <li><code>NOT IN</code> with a subquery that may contain a <code>NULL</code>.</li>
      </ul>
    </>
  )
}
