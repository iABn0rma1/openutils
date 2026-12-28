import { jsonpath } from 'json-p3'
import { useEffect, useMemo, useState } from 'react'
import { Editor } from '../../components/Editor'
import { ToolPage } from '../../components/Layout'
import { CopyButton, markUsed, Note, PanelHead, ShareButton, Tabs } from '../../components/ui'
import { byteLength, bytes } from '../../lib/bytes'
import { download } from '../../lib/download'
import { useDebounced } from '../../lib/hooks'
import { readShare } from '../../lib/share'
import type { View } from '../../site'
import { toCsv, toTable } from './csv'
import { diff } from './diff'
import { format, JsonError, minify, parse, type Parsed } from './parse'
import { GUIDES } from './guides'
import { ShapeView } from './ShapeView'
import { Tree } from './Tree'

const SAMPLE = `{"store":{"name":"Corner Books","open":true,"books":[{"title":"The Left Hand of Darkness","author":"Ursula K. Le Guin","price":12.5,"stock":{"shelf":4,"warehouse":18}},{"title":"Piranesi","author":"Susanna Clarke","price":9.99,"stock":{"shelf":0,"warehouse":7}},{"title":"Kindred","author":"Octavia E. Butler","price":11,"stock":{"shelf":2,"warehouse":0}}]}}`
const SAMPLE_B = SAMPLE.replace('"price":12.5', '"price":13.5').replace('"open":true', '"open":true,"city":"Leeds"')

const TABS = [
  ['shape', 'Shape'], ['format', 'Format'], ['tree', 'Tree'], ['path', 'JSONPath'], ['diff', 'Compare'], ['csv', 'CSV'],
] as const
type Tab = (typeof TABS)[number][0]

type Result = { ok: Parsed; error?: undefined } | { ok?: undefined; error: JsonError } | null
function read(text: string): Result {
  if (!text.trim()) return null
  try {
    return { ok: parse(text) }
  } catch (e) {
    if (e instanceof JsonError) return { error: e }
    throw e
  }
}

const INDENTS = { '2': '  ', '4': '    ', tab: '\t' }
/** What a first-time visitor sees, so the page is never empty. */
const FIRST = format(parse(SAMPLE).root, '  ')
const FIRST_B = format(parse(SAMPLE_B).root, '  ')
const PREVIEW_ROWS = 100
const LIST_LIMIT = 500

function Problem({ error, where }: { error: JsonError; where?: string }) {
  return (
    <Note tone="bad">
      <strong>{where ? `${where}, line` : 'Line'} {error.at.line}, column {error.at.column}.</strong> {error.message}
    </Note>
  )
}

export default function JsonStudio({ view }: { view?: View }) {
  const [text, setText] = useState(FIRST)
  const [other, setOther] = useState(FIRST_B)
  const [tab, setTab] = useState<Tab>((view?.start as Tab) ?? 'shape')
  const [indent, setIndent] = useState<keyof typeof INDENTS>('2')
  const [sort, setSort] = useState(false)
  const [path, setPath] = useState('$.store.books[?@.price > 10].title')
  const [delimiter, setDelimiter] = useState(',')
  const [fileError, setFileError] = useState('')

  useEffect(() => {
    const s = readShare(['text', 'other', 'tab', 'path'] as const)
    if (!s) return
    setText(s.text ?? '')
    setOther(s.other ?? '')
    if (s.path) setPath(s.path)
    if (TABS.some(([t]) => t === s.tab)) setTab(s.tab as Tab)
  }, [])

  const settled = useDebounced(text, 150)
  const settledOther = useDebounced(other, 150)
  const result = useMemo(() => read(settled), [settled])
  const otherResult = useMemo(() => (tab === 'diff' ? read(settledOther) : null), [settledOther, tab])
  const root = result?.ok?.root

  const errorMarks = (r: Result, src: string) =>
    r?.error ? [{ from: Math.min(r.error.at.offset, src.length - 1), to: Math.min(r.error.at.offset, src.length - 1) + 1, className: 'cm-err' }] : []
  const marks = useMemo(() => errorMarks(result, settled), [result, settled])
  const otherMarks = useMemo(() => errorMarks(otherResult, settledOther), [otherResult, settledOther])

  const settledPath = useDebounced(path)
  const query = useMemo(() => {
    if (tab !== 'path' || !root) return null
    try {
      const nodes = [...jsonpath.query(settledPath, JSON.parse(settled.replace(/^\ufeff/, '')))]
      return { nodes: nodes.map((n) => ({ path: n.normalizedPath(), value: n.value })) }
    } catch (e) {
      return { error: (e as Error).message }
    }
  }, [tab, root, settled, settledPath])

  const table = useMemo(() => (tab === 'csv' && root ? toTable(root) : null), [tab, root])
  const changes = useMemo(
    () => (tab === 'diff' && root && otherResult?.ok ? diff(root, otherResult.ok.root) : null),
    [tab, root, otherResult],
  )

  const rewrite = (fn: (p: Parsed) => string) => {
    const r = read(text)
    if (r?.ok) setText(fn(r.ok))
  }
  const openFile = async (file?: File) => {
    if (!file) return
    setFileError('')
    if (file.size > 25_000_000) return setFileError('That file is over 25 MB, which is too large to edit comfortably in a browser tab.')
    setText(await file.text())
  }

  const waiting = !result ? (
    <p className="p-4 text-sm text-soft">Paste JSON on the left, or load the sample to try it.</p>
  ) : result.error ? (
    <p className="p-4 text-sm text-soft">Fix the error in your JSON to see this view.</p>
  ) : null

  return (
    <ToolPage id="json" view={view} headline="See the shape of your data." docs={GUIDES[view?.path ?? ''] ?? <Docs />}>
      <div className="grid gap-4 lg:grid-cols-2">
        <section
          className="panel flex flex-col"
          aria-label="Input"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            if (e.dataTransfer.files.length) {
              e.preventDefault()
              openFile(e.dataTransfer.files[0])
            }
          }}
        >
          <PanelHead title="Your JSON">
            <label className="btn focus-within:outline-2 focus-within:outline-accent">
              Open file
              <input type="file" accept=".json,.txt,application/json" className="sr-only" onChange={(e) => (openFile(e.target.files?.[0]), (e.target.value = ''))} />
            </label>
            <button type="button" className="btn" onClick={() => (setText(SAMPLE), setOther(SAMPLE_B))}>Sample</button>
            <button type="button" className="btn" disabled={!text} onClick={() => setText('')}>Clear</button>
          </PanelHead>
          <Editor value={text} onChange={setText} label="JSON input" language="json" marks={marks} placeholder="Paste JSON here, or drop a file" className="h-72 lg:h-[34rem]" />
          <div className="space-y-2 border-t border-line p-3">
            {fileError && <Note tone="bad">{fileError}</Note>}
            {result?.error && <Problem error={result.error} />}
            {result?.ok && (
              <Note tone="good">Valid JSON, {bytes(byteLength(settled))}.</Note>
            )}
            {result?.ok?.warnings.length ? (
              <Note tone="warn">
                <ul className="space-y-1">
                  {result.ok.warnings.slice(0, 4).map((w, i) => (
                    <li key={i}><strong>Line {w.at.line}.</strong> {w.message}</li>
                  ))}
                  {result.ok.warnings.length > 4 && <li>More warnings like these follow.</li>}
                </ul>
              </Note>
            ) : null}
            {!result && <p className="py-2 text-sm text-soft">Errors show up here with their line and a suggested fix.</p>}
          </div>
        </section>

        <section className="panel flex min-w-0 flex-col" aria-label="Result">
          <Tabs tabs={TABS} value={tab} onChange={setTab} label="JSON views" />

          {tab === 'shape' && (waiting ?? <ShapeView root={root!} onPick={(p) => (setPath(p), setTab('path'))} />)}

          {tab === 'format' && (
            <div className="space-y-5 p-4">
              <div className="flex flex-wrap items-center gap-4">
                <label className="flex items-center gap-2 text-sm">
                  Indent
                  <select className="field" value={indent} onChange={(e) => setIndent(e.target.value as keyof typeof INDENTS)}>
                    <option value="2">2 spaces</option>
                    <option value="4">4 spaces</option>
                    <option value="tab">Tab</option>
                  </select>
                </label>
                <label className="flex min-h-9 items-center gap-2 text-sm">
                  <input type="checkbox" className="size-4 accent-(--accent)" checked={sort} onChange={(e) => setSort(e.target.checked)} />
                  Sort keys A to Z
                </label>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn btn-main" disabled={!root} onClick={() => rewrite((p) => format(p.root, INDENTS[indent], sort))}>Format</button>
                <button type="button" className="btn" disabled={!root} onClick={() => rewrite((p) => minify(p.root, sort))}>Minify</button>
                <CopyButton text={text} disabled={!text} label="Copy JSON" />
                <button type="button" className="btn" disabled={!text} onClick={() => (download('data.json', text, 'application/json'), markUsed())}>Download</button>
                <ShareButton state={() => ({ text, other, tab, path })} />
              </div>
              {root && <Sizes text={settled} parsed={result!.ok!} />}
              {waiting}
            </div>
          )}

          {tab === 'tree' && (waiting ?? <div className="h-96 overflow-auto p-4 lg:h-[38rem]"><Tree root={root!} /></div>)}

          {tab === 'path' && (
            <div className="flex flex-col">
              <div className="flex flex-wrap items-end gap-2 border-b border-line p-3">
                <label className="min-w-0 flex-1 text-sm">
                  <span className="label mb-1 block">Query</span>
                  <input className="field w-full font-mono" value={path} spellCheck={false} onChange={(e) => setPath(e.target.value)} />
                </label>
                <CopyButton label="Copy results" disabled={!query?.nodes?.length} text={() => JSON.stringify(query!.nodes!.map((n) => n.value), null, 2)} />
              </div>
              {waiting ??
                (query?.error ? (
                  <div className="p-3"><Note tone="bad">{query.error}</Note></div>
                ) : (
                  <div className="max-h-[32rem] overflow-auto p-3">
                    <p className="mb-3 text-sm text-soft" role="status">
                      {query?.nodes?.length === 1 ? '1 match' : `${query?.nodes?.length ?? 0} matches`}
                    </p>
                    <ul className="space-y-3 font-mono text-[13.5px]">
                      {query?.nodes?.slice(0, LIST_LIMIT).map((n) => (
                        <li key={n.path}>
                          <p className="break-words text-soft">{n.path}</p>
                          <pre className="break-words whitespace-pre-wrap">{JSON.stringify(n.value, null, 2)}</pre>
                        </li>
                      ))}
                    </ul>
                    {(query?.nodes?.length ?? 0) > LIST_LIMIT && <p className="mt-3 text-sm text-soft">Showing the first {LIST_LIMIT}. Copy results includes all of them.</p>}
                  </div>
                ))}
            </div>
          )}

          {tab === 'diff' && (
            <div className="flex flex-col">
              <PanelHead title="Compare with">
                <button type="button" className="btn" disabled={!text && !other} onClick={() => (setText(other), setOther(text))}>Swap sides</button>
              </PanelHead>
              <Editor value={other} onChange={setOther} label="JSON to compare with" language="json" marks={otherMarks} placeholder="Paste the second document here" className="h-60" />
              <div className="border-t border-line p-3">
                {otherResult?.error && <Problem error={otherResult.error} where="Second document" />}
                {!otherResult && <p className="text-sm text-soft">Differences are listed by path. Key order and number spelling, such as 1 and 1.0, are ignored.</p>}
                {otherResult?.ok && waiting}
                {changes && (changes.length === 0 ? (
                  <Note tone="good">Both documents hold the same data.</Note>
                ) : (
                  <>
                    <p className="mb-2 text-sm text-soft" role="status">{changes.length === 1 ? '1 difference' : `${changes.length} differences`}</p>
                    <ul className="max-h-72 divide-y divide-line overflow-auto font-mono text-[13px]">
                      {changes.slice(0, LIST_LIMIT).map((c, i) => (
                        <li key={i} className="py-2">
                          <p className="break-words">
                            <span className="mr-2 font-sans font-semibold">{{ added: 'Added', removed: 'Removed', changed: 'Changed' }[c.kind]}</span>
                            {c.path}
                          </p>
                          {c.before !== undefined && <p className="mt-1 line-clamp-4 rounded bg-bad-wash px-2 py-0.5 break-words text-bad">− {c.before}</p>}
                          {c.after !== undefined && <p className="mt-1 line-clamp-4 rounded bg-good-wash px-2 py-0.5 break-words text-good">+ {c.after}</p>}
                        </li>
                      ))}
                    </ul>
                    {changes.length > LIST_LIMIT && <p className="mt-2 text-sm text-soft">Showing the first {LIST_LIMIT}.</p>}
                  </>
                ))}
              </div>
            </div>
          )}

          {tab === 'csv' && (
            <div className="flex min-h-0 flex-col">
              <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
                <label className="flex items-center gap-2 text-sm">
                  Separator
                  <select className="field" value={delimiter} onChange={(e) => setDelimiter(e.target.value)}>
                    <option value=",">Comma</option>
                    <option value=";">Semicolon</option>
                    <option value={'\t'}>Tab</option>
                  </select>
                </label>
                <CopyButton label="Copy CSV" disabled={!table} text={() => toCsv(table!, delimiter)} />
                <button type="button" className="btn" disabled={!table} onClick={() => (download(delimiter === '\t' ? 'data.tsv' : 'data.csv', toCsv(table!, delimiter), 'text/csv'), markUsed())}>Download</button>
              </div>
              {waiting ?? (
                <div className="max-h-[32rem] overflow-auto">
                  <table className="w-full text-left font-mono text-[13px]">
                    <thead className="sticky top-0 bg-sunk">
                      <tr>{table!.columns.map((c) => <th key={c} scope="col" className="px-3 py-2 whitespace-nowrap">{c}</th>)}</tr>
                    </thead>
                    <tbody>
                      {table!.rows.slice(0, PREVIEW_ROWS).map((r, i) => (
                        <tr key={i} className="border-t border-line">{r.map((v, k) => <td key={k} className="max-w-72 truncate px-3 py-1.5">{v}</td>)}</tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="p-3 text-sm text-soft">
                    {table!.rows.length === 1 ? '1 row' : `${table!.rows.length} rows`}
                    {table!.rows.length > PREVIEW_ROWS && `. Showing the first ${PREVIEW_ROWS}; the export has all of them`}
                  </p>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </ToolPage>
  )
}

function Sizes({ text, parsed }: { text: string; parsed: Parsed }) {
  const [now, small] = useMemo(() => [byteLength(text), byteLength(minify(parsed.root))], [text, parsed])
  return (
    <p className="text-sm text-soft">
      {now > small ? `Minifying saves ${bytes(now - small)} (${Math.round((1 - small / now) * 100)}%).` : 'This is already as small as it gets.'}
    </p>
  )
}

function Docs() {
  return (
    <>
      <h2>Formatting without changing your data</h2>
      <p>
        Many formatters read JSON into JavaScript values and write it back out. That silently changes large numbers:{' '}
        <code>12345678901234567890</code> comes back as <code>12345678901234567000</code>. JSON Studio keeps every number and string
        exactly as you wrote it, and warns you when a number would lose precision elsewhere or a key is repeated.
      </p>
      <h2>Pretty print, or minify</h2>
      <p>
        Format works as a JSON beautifier: it adds line breaks and spaces so people can read the document. Minify takes them all out again, which makes a smaller file for a
        program to load. Both give any JSON parser exactly the same data.
      </p>
      <h2>How to fix invalid JSON</h2>
      <p>Like a JSON lint tool, the checker stops at the first mistake and shows its line and column. These four cause most of them:</p>
      <ul>
        <li><strong>Trailing comma.</strong> <code>[1, 2,]</code> works in JavaScript but not in JSON.</li>
        <li><strong>Single quotes.</strong> Keys and strings need double quotes.</li>
        <li><strong>Python output.</strong> <code>True</code>, <code>False</code> and <code>None</code> are <code>true</code>, <code>false</code> and <code>null</code>. Use <code>json.dumps()</code> rather than <code>print()</code>.</li>
        <li><strong>Comments.</strong> Config files such as <code>tsconfig.json</code> allow them, but JSON itself does not.</li>
      </ul>
      <h2>JSONPath examples</h2>
      <p>Queries follow the JSONPath standard, RFC 9535. Load the sample and try these:</p>
      <ul>
        <li><code>$..title</code> finds every title, at any depth.</li>
        <li><code>$.store.books[0]</code> is the first book, and <code>[-1]</code> is the last.</li>
        <li><code>$.store.books[?@.stock.shelf == 0]</code> finds books that are out on the shelf.</li>
      </ul>
      <p>Query results are read as JavaScript values, so very large numbers are rounded in this view.</p>
      <h2>How CSV conversion works</h2>
      <p>
        Each item in a list becomes a row. Nested objects become columns such as <code>stock.shelf</code>, lists inside a row stay as
        JSON, and missing or null values are left empty. If the document holds a single list inside other objects, like <code>{'{"data": [...]}'}</code>, that list is used.
      </p>
    </>
  )
}
