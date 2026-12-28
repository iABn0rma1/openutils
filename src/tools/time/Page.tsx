import { useEffect, useMemo, useState } from 'react'
import { ToolPage } from '../../components/Layout'
import { CopyButton, markUsed, Note, PanelHead, ShareButton, Tabs } from '../../components/ui'
import { download } from '../../lib/download'
import { useDebounced, useNow, useTour } from '../../lib/hooks'
import { readShare } from '../../lib/share'
import { relative } from '../../lib/time'
import type { View } from '../../site'
import { csv, localLabel, samples } from './code'
import { Docs, GUIDES } from './guides'
import { dateText, discord, floorDiv, human, isZone, parts, read, readAs, StampError, timeText, toMs, UNITS, write, type Reading, type Row } from './stamp'
import { Tape } from './Tape'

/** What each page about one job opens with. */
const STARTS: Record<string, { text: string; as?: string; code?: string; first?: string }> = {
  now: { text: 'now' }, date: { text: '2026-01-01 09:00' }, iso: { text: '2026-01-01T09:00:00+05:30', first: 'text' }, sql: { text: '2026-01-01 09:00:00', code: 'mysql', first: 'sql' },
  discord: { text: '2026-12-31 23:59' }, excel: { text: '46023.375', as: 'excel', first: 'systems' }, filetime: { text: '134116992000000000', as: 'filetime', first: 'systems', code: 'powershell' },
  ticks: { text: '639028224000000000', as: 'ticks', first: 'systems', code: 'csharp' }, id: { text: '0192f3a8-6c00-7cc3-98c4-dc0c0c07398f' },
}
const TOUR = ['Thu, 01 Jan 2026 05:30:00 +0530', '639028224000000000', '0x6955b900', '6955b9000000000000000000', '1767225600']
const LIST = '1767225600\n1767225600000\n2026-03-08 14:30\nThu, 05 Mar 2026 14:07:09 GMT\n46023.5'
/** Stands in for the time until the page knows it. */
const FIRST = Date.UTC(2026, 0, 1)

type Outcome = { ok: Reading[]; error?: undefined } | { ok?: undefined; error: string }
function attempt(f: () => Reading[]): Outcome {
  try {
    return { ok: f() }
  } catch (e) {
    if (e instanceof StampError) return { error: e.message }
    throw e
  }
}

const Rows = ({ rows }: { rows: Row[] }) => (
  <ul className="divide-y divide-line">
    {rows.map((r) => (
      <li key={r.id} className="flex items-center gap-3 px-4 py-2">
        <div className="min-w-0 flex-1 sm:grid sm:grid-cols-[13rem_1fr] sm:items-baseline sm:gap-4">
          <p className="text-sm font-semibold">{r.name}{r.note && <span className="block text-xs font-normal text-soft">{r.note}</span>}</p>
          <p className="font-mono text-sm break-all tabular-nums">{r.value}</p>
        </div>
        <CopyButton text={r.value} />
      </li>
    ))}
  </ul>
)

export default function TimestampConverter({ view }: { view?: View }) {
  const start = STARTS[view?.start ?? ''] ?? { text: '1767225600' }
  const [text, setText] = useState(start.text)
  const [as, setAs] = useState(start.as ?? '')
  const [zone, setZone] = useState('UTC')
  const [zones, setZones] = useState(['UTC'])
  const [lang, setLang] = useState(start.code ?? 'javascript')
  const [list, setList] = useState('')
  const now = useNow()
  const put = (t: string, format = '') => {
    setText(t)
    setAs(format)
  }
  const tour = useTour(TOUR.length, 2600, (i) => put(TOUR[i]))

  useEffect(() => {
    const all = [...new Set(['UTC', ...Intl.supportedValuesOf('timeZone')])]
    const s = readShare(['text', 'as', 'zone'] as const)
    const local = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
    const wanted = s?.zone && isZone(s.zone) ? s.zone : local
    setZones(all.includes(wanted) ? all : [wanted, ...all])
    setZone(wanted)
    if (s?.text) put(s.text, s.as)
    else if (!view) tour.start()
    // Runs once, when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const second = Math.floor((now ?? FIRST) / 1000) * 1000
  const all = useMemo(() => attempt(() => read(text, { zone, now: second })), [text, zone, second])
  const result = useMemo(() => (as ? attempt(() => [readAs(text, as, { zone, now: second })]) : all), [all, as, text, zone, second])
  const r = result.ok?.[0]
  const ns = r?.ns
  // "now" has no answer until the page is running.
  const waiting = now === null && (r?.id === 'now' || r?.id === 'words')
  const words = useMemo(() => (ns === undefined ? null : human(ns, zone)), [ns, zone])
  const p = useMemo(() => (ns === undefined ? null : parts(ns, zone)), [ns, zone])
  const groups = useMemo(() => {
    if (ns === undefined) return []
    const g = write(ns, zone)
    return start.first ? [...g.filter((x) => x.id === start.first), ...g.filter((x) => x.id !== start.first)] : g
  }, [ns, zone, start.first])
  const code = useMemo(() => (ns === undefined ? [] : samples(ns)), [ns])
  const sample = code.find((c) => c.id === lang)
  const kind = sample?.kind ?? 'code'
  const seconds = ns === undefined ? null : floorDiv(ns, 1_000_000_000n)
  const place = zone.replaceAll('_', ' ')
  const numeric = /^\s*[+-]?[\d_,.]+\s*$/.test(text)
  const others = (all.ok ?? []).filter((x) => x.ns !== ns)
  const inYears = p && p.y >= 1 && p.y <= 9999

  return (
    <ToolPage id="time" view={view} headline="Any timestamp. In plain words." demo={tour.on} docs={GUIDES[view?.path ?? ''] ?? <Docs />}>
      <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2" style={{ color: 'var(--stage-ink)' }}>
        <p className="font-semibold">Unix time now</p>
        <p className="min-w-[10ch] font-mono text-4xl font-bold tabular-nums" aria-live="off" data-now>{now === null ? '\u00a0' : Math.floor(now / 1000)}</p>
        <CopyButton text={() => String(Math.floor(Date.now() / 1000))} label="Copy now" />
        <button type="button" className="btn" onClick={() => put('now')}>Follow the clock</button>
      </div>

      <section className="panel" aria-label="Convert">
        <div className="grid gap-3 p-4 lg:grid-cols-[1fr_auto_auto_auto] lg:items-end">
          <label className="min-w-0">
            <span className="label mb-1 block">Timestamp or date, in any format</span>
            <input className="field min-h-14 w-full font-mono text-xl sm:text-2xl" value={text} spellCheck={false} autoComplete="off" autoCapitalize="off" onChange={(e) => put(e.target.value, numeric && as && !['compact', 'mdy', 'dmy'].includes(as) ? as : '')} />
          </label>
          <label className="min-w-0">
            <span className="label mb-1 block">Read as</span>
            <select className="field min-h-14 w-full lg:w-56" value={as} onChange={(e) => setAs(e.target.value)}>
              <option value="">{all.ok ? `Automatic: ${all.ok[0].name}` : 'Automatic'}</option>
              {!numeric && all.ok && all.ok.length > 1 && all.ok.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
              {numeric && UNITS.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
              {numeric && <><option value="discord">Discord ID</option><option value="twitter">X / Twitter ID</option></>}
            </select>
          </label>
          <label className="min-w-0">
            <span className="label mb-1 block">Time zone</span>
            <select className="field min-h-14 w-full lg:w-52" value={zone} onChange={(e) => setZone(e.target.value)}>{zones.map((z) => <option key={z}>{z}</option>)}</select>
          </label>
          <div className="[&>button]:min-h-14 [&>button]:w-full"><ShareButton state={() => ({ text, as, zone })} /></div>
        </div>

        {result.error !== undefined && <div className="border-t border-line p-4"><Note tone="bad">{result.error}</Note></div>}
        {r && words && p && (
          <div className={`border-t border-line ${waiting ? 'invisible' : ''}`}>
            <div className="grid divide-line max-lg:divide-y lg:grid-cols-[3fr_2fr] lg:divide-x">
              <div className="p-5" data-words>
                <p className="label">In plain words</p>
                <p className="mt-1 text-3xl leading-tight font-extrabold tracking-tight sm:text-4xl">{words.date}</p>
                <p className="mt-1 text-xl font-semibold break-words"><span className="tabular-nums">{words.time}</span> <span className="font-normal text-soft">in {place}{zone === 'UTC' ? '' : `, ${localLabel(p.off)}`}</span></p>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <CopyButton className="btn btn-main" text={`${words.date}, ${words.time} ${localLabel(p.off)}`} label="Copy date" />
                  {now !== null && <p className="text-soft">{relative(toMs(r.ns), now)}</p>}
                </div>
              </div>
              <div className="min-w-0 p-5" data-unix>
                <p className="label">As a Unix timestamp</p>
                <p className="mt-1 font-mono text-3xl leading-tight font-bold break-all tabular-nums sm:text-4xl">{String(seconds)}</p>
                <p className="mt-1 font-mono text-soft break-all tabular-nums">{String(floorDiv(r.ns, 1_000_000n))} <span className="font-sans">in milliseconds</span></p>
                <div className="mt-3 flex flex-wrap gap-2"><CopyButton className="btn btn-main" text={String(seconds)} label="Copy seconds" /><CopyButton text={String(floorDiv(r.ns, 1_000_000n))} label="Copy milliseconds" /></div>
              </div>
            </div>
            <div className="space-y-3 border-t border-line p-4 text-sm">
              <p>
                Read as <strong>{r.name}</strong>.{r.assumed && ` It does not say which time zone it is in, so ${place} was used.`}
              </p>
              {r.note && <Note tone="warn">{r.note}</Note>}
              {others.length > 0 && (
                <details open={others.length < 3}>
                  <summary className="cursor-pointer font-semibold">{others.length === 1 ? 'One other way to read it' : `${others.length} other ways to read it`}</summary>
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {others.map((x) => {
                      const w = human(x.ns, zone)
                      return <li key={x.id}><button type="button" className="btn h-auto py-1.5 text-left" onClick={() => setAs(x.id)}><span><span className="font-semibold">{x.name}</span><span className="block text-soft">{w.date.replace(/^\w+, /, '')}, {w.time.slice(0, 5)}</span></span></button></li>
                    })}
                  </ul>
                </details>
              )}
            </div>
            <div className="flex flex-wrap items-end gap-3 border-t border-line p-4">
              <p className="w-full font-semibold sm:w-auto sm:self-center">Or pick a date and time</p>
              <label><span className="sr-only">Date</span><input type="date" className="field min-h-11" value={inYears ? dateText(p) : ''} min="0001-01-01" max="9999-12-31" onChange={(e) => e.target.value && put(`${e.target.value} ${timeText(p)}`)} /></label>
              <label><span className="sr-only">Time</span><input type="time" step={1} className="field min-h-11" value={timeText(p)} onChange={(e) => e.target.value && inYears && put(`${dateText(p)} ${e.target.value}`)} /></label>
              <button type="button" className="btn min-h-11" onClick={() => put('today')}>Start of today</button>
              <button type="button" className="btn min-h-11" onClick={() => put('in 1 day')}>This time tomorrow</button>
            </div>
          </div>
        )}
      </section>

      {view?.start === 'discord' && ns !== undefined && (
        <section className="panel mt-4">
          <PanelHead title="Discord tags" />
          <ul className="divide-y divide-line">
            {discord(ns, zone, now ?? FIRST, relative).map((d) => (
              <li key={d.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5">
                <span className="w-32 text-sm font-semibold">{d.name}</span>
                <span className="min-w-0 flex-1 basis-56"><span className="rounded bg-sunk px-1.5 py-0.5">{now === null && d.id === 'R' ? '…' : d.note}</span></span>
                <code className="font-mono text-sm">{d.value}</code>
                <CopyButton text={d.value} />
              </li>
            ))}
          </ul>
          <p className="border-t border-line p-4 text-sm text-soft">Everyone sees the time in their own time zone and language, so the wording in Discord can differ a little from this.</p>
        </section>
      )}

      <Tape seconds={seconds === null ? null : Number(seconds)} now={now} says={words ? words.date : 'No date'} onPick={(s) => put(String(s))} />

      <div className="mt-6 grid items-start gap-4 lg:grid-cols-2">
        {[0, 1].map((side) => (
          <div key={side} className="min-w-0 space-y-4">
            {groups.filter((_, i) => (groups[0]?.id === 'systems' ? (i === 0 ? 0 : 1) : i === groups.length - 1 ? 1 : 0) === side).map((g) => (
              <section key={g.id} className="panel"><PanelHead title={g.name} /><Rows rows={g.rows} /></section>
            ))}
          </div>
        ))}
      </div>

      {sample && (
        <section className="panel mt-4">
          <PanelHead title="Do it in code">
            <select className="field max-w-56" aria-label="Language or database" value={lang} onChange={(e) => setLang(e.target.value)}>
              <optgroup label="Databases">{code.filter((c) => c.kind === 'sql').map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</optgroup>
              <optgroup label="Languages">{code.filter((c) => c.kind === 'code').map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</optgroup>
            </select>
          </PanelHead>
          <Tabs label="Popular" value={lang} onChange={setLang} tabs={code.filter((c) => (kind === 'sql' ? c.kind === 'sql' : ['javascript', 'python', 'java', 'csharp', 'php', 'go', 'shell', lang].includes(c.id))).map((c) => [c.id, c.name.replace(/ and .*/, '')] as const)} />
          <div className="grid divide-line max-lg:divide-y lg:grid-cols-3 lg:divide-x">
            {([['Timestamp to date', sample.toDate], ['Date to timestamp', sample.toUnix], ['The current timestamp', sample.now]] as const).map(([name, body]) => (
              <div key={name} className="min-w-0 p-4">
                <div className="mb-2 flex items-center justify-between gap-2"><h3 className="text-sm font-semibold">{name}</h3><CopyButton text={body} /></div>
                <pre className="overflow-x-auto rounded-md bg-sunk p-3 font-mono text-[13px] leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]">{body}</pre>
              </div>
            ))}
          </div>
          {sample.note && <p className="border-t border-line p-4 text-sm text-soft">{sample.note}</p>}
        </section>
      )}

      <Batch list={list} setList={setList} zone={zone} now={second} />
    </ToolPage>
  )
}

const MOST = 10_000

function Batch({ list, setList, zone, now }: { list: string; setList: (s: string) => void; zone: string; now: number }) {
  const slow = useDebounced(list)
  const lines = useMemo(() => slow.split(/\r?\n/).map((l) => l.trim()).filter(Boolean), [slow])
  const minute = Math.floor(now / 60_000) * 60_000
  const rows = useMemo(() => lines.slice(0, MOST).map((l) => {
    const r = attempt(() => read(l, { zone, now: minute }))
    if (!r.ok) return [l, 'Not read', r.error!, '', '']
    const x = r.ok[0]
    const p = parts(x.ns, zone)
    return [l, x.name, `${dateText(p)} ${timeText(p)}`, new Date(toMs(x.ns)).toISOString(), String(floorDiv(x.ns, 1_000_000_000n))]
  }), [lines, zone, minute])
  const table = () => csv([['input', 'format', `date (${zone})`, 'iso_utc', 'unix_seconds'], ...rows])
  return (
    <section className="panel mt-4">
      <PanelHead title="Convert a whole list">
        {rows.length ? <><CopyButton text={table} label="Copy as CSV" /><button type="button" className="btn" onClick={() => (download('timestamps.csv', table(), 'text/csv'), markUsed())}>Download CSV</button></> : <button type="button" className="btn" onClick={() => setList(LIST)}>Try an example</button>}
      </PanelHead>
      <div className="grid gap-4 p-4 lg:grid-cols-[1fr_2fr]">
        <textarea className="field h-56 w-full resize-y p-3 font-mono text-sm" aria-label="Timestamps, one on each line" placeholder="One timestamp or date on each line. Formats can be mixed." value={list} spellCheck={false} onChange={(e) => setList(e.target.value)} />
        <div className="max-h-96 min-w-0 overflow-auto">
          {rows.length ? (
            <table className="w-full text-left text-sm">
              <thead><tr className="text-soft">{['Input', 'Read as', place(zone), 'Unix seconds'].map((h) => <th key={h} className="py-1.5 pr-4 font-semibold">{h}</th>)}</tr></thead>
              <tbody>{rows.slice(0, 200).map((c, i) => (
                <tr key={i} className="border-t border-line align-top"><td className="max-w-48 py-1.5 pr-4 font-mono break-all">{c[0]}</td><td className={`py-1.5 pr-4 ${c[4] ? '' : 'text-bad'}`}>{c[1]}</td><td className="py-1.5 pr-4 tabular-nums">{c[2]}</td><td className="py-1.5 font-mono tabular-nums">{c[4]}</td></tr>
              ))}</tbody>
            </table>
          ) : <p className="text-soft">Paste a column from a log, a query result or a spreadsheet. The dates appear here, ready to copy back as CSV.</p>}
          {rows.length > 200 && <p className="mt-2 text-sm text-soft">Showing 200 of {rows.length.toLocaleString('en-US')}. The CSV has all of them.</p>}
          {lines.length > MOST && <Note tone="warn">Only the first {MOST.toLocaleString('en-US')} lines are converted.</Note>}
        </div>
      </div>
    </section>
  )
}
const place = (zone: string) => zone.replaceAll('_', ' ')
