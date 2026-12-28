import { useEffect, useMemo, useState } from 'react'
import { ToolPage } from '../../components/Layout'
import { CopyButton, Note, PanelHead, ShareButton } from '../../components/ui'
import { useNow, useTour } from '../../lib/hooks'
import { readShare } from '../../lib/share'
import { relative } from '../../lib/time'
import { advice, CronError, describe, FIELDS, nextRuns, parseCron, PRESETS, type Cron, type Field, type FieldSpec, type Shape } from './cron'
import { Sky } from './Sky'

const show = (f: FieldSpec, n: number) => (f.names ? f.names[n - f.min].slice(0, 3) : f.unit === 'hour' || f.unit === 'minute' ? String(n).padStart(2, '0') : String(n))

function compact(values: number[]): string {
  return values.join(',')
}

function FieldEditor({ spec, field, onChange }: { spec: FieldSpec; field: Field; onChange: (text: string) => void }) {
  const { shape } = field
  const all = Array.from({ length: spec.max - spec.min + 1 }, (_, i) => spec.min + i)
  const canStep = spec.unit !== 'weekday'
  const setMode = (mode: Shape['mode']) => {
    if (mode === 'every') onChange('*')
    if (mode === 'step') onChange(`*/${spec.unit === 'minute' ? 5 : 2}`)
    if (mode === 'list') onChange(field.values.length < all.length && field.values.length <= 12 ? compact(field.values) : String(spec.min))
    if (mode === 'range') onChange(spec.unit === 'weekday' ? '1-5' : spec.unit === 'hour' ? '9-17' : `${spec.min}-${Math.min(spec.min + 9, spec.max)}`)
  }
  const pick = (n: number, on: boolean) => {
    const now = shape.mode === 'list' ? shape.values : []
    const next = on ? [...now, n].sort((a, b) => a - b) : now.filter((x) => x !== n)
    onChange(next.length ? compact(next) : '*')
  }
  return (
    <fieldset className="min-w-0 border-b border-line p-4 last:border-0">
      <legend className="sr-only">{spec.name}</legend>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="label w-28" aria-hidden="true">{spec.name}</span>
        <select className="field" aria-label={`${spec.name} schedule`} value={shape.mode} onChange={(e) => setMode(e.target.value as Shape['mode'])}>
          <option value="every">Every {spec.unit}</option>
          {canStep && <option value="step">Every few {spec.unit}s</option>}
          <option value="list">Chosen {spec.unit}s</option>
          <option value="range">A range of {spec.unit}s</option>
          {(shape.mode === 'custom' || (!canStep && shape.mode === 'step')) && <option value={shape.mode}>Custom: {field.text}</option>}
        </select>
        {shape.mode === 'step' && canStep && (
          <label className="flex items-center gap-2 text-sm">
            Every
            <select className="field" value={shape.step} onChange={(e) => onChange(`*/${e.target.value}`)}>
              {[...new Set([...all.filter((n) => n >= 2 && n <= Math.ceil(spec.max / 2)), shape.step])].sort((a, b) => a - b).map((n) => <option key={n}>{n}</option>)}
            </select>
            {spec.unit}s
          </label>
        )}
        {shape.mode === 'range' && (
          <span className="flex items-center gap-2 text-sm">
            <select className="field" aria-label={`${spec.name} from`} value={shape.from} onChange={(e) => onChange(`${e.target.value}-${Math.max(shape.to, Number(e.target.value))}`)}>
              {all.map((n) => <option key={n} value={n}>{show(spec, n)}</option>)}
            </select>
            to
            <select className="field" aria-label={`${spec.name} to`} value={shape.to} onChange={(e) => onChange(`${shape.from}-${e.target.value}`)}>
              {all.filter((n) => n >= shape.from).map((n) => <option key={n} value={n}>{show(spec, n)}</option>)}
            </select>
          </span>
        )}
      </div>
      {shape.mode === 'list' && (
        <div className="mt-3 flex flex-wrap gap-1">
          {all.map((n) => {
            const on = shape.values.includes(n)
            return (
              <button key={n} type="button" aria-pressed={on} aria-label={spec.names?.[n - spec.min] ?? `${spec.unit} ${n}`} onClick={() => pick(n, !on)}
                className={`h-8 min-w-9 rounded px-1.5 text-sm tabular-nums ${on ? 'bg-accent font-semibold text-on-accent' : 'bg-sunk hover:bg-wash'}`}>
                {show(spec, n)}
              </button>
            )
          })}
        </div>
      )}
    </fieldset>
  )
}

const TOUR = ['0 */3 * * *', '15,45 6,18 * * 1,3,5', '*/10 9-17 * * *', '0 22 * * 6,0', '30 9 * * 1-5']

export default function CronBuilder() {
  const [text, setText] = useState('30 9 * * 1-5')
  const [zone, setZone] = useState('UTC')
  const [zones, setZones] = useState<string[]>(['UTC'])
  const now = useNow()
  const tour = useTour(TOUR.length, 2600, (i) => setText(TOUR[i]))

  useEffect(() => {
    const all = [...new Set(['UTC', ...Intl.supportedValuesOf('timeZone')])]
    const s = readShare(['text', 'zone'] as const)
    const local = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
    const wanted = s?.zone && isZone(s.zone) ? s.zone : local
    setZones(all.includes(wanted) ? all : [wanted, ...all])
    setZone(wanted)
    if (s?.text) setText(s.text)
    else tour.start()
    // Runs once, when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const parsed = useMemo((): { ok: Cron; error?: undefined } | { ok?: undefined; error: string } => {
    try {
      return { ok: parseCron(text) }
    } catch (e) {
      if (e instanceof CronError) return { error: e.message }
      throw e
    }
  }, [text])
  // The builder keeps showing the last valid schedule while someone types.
  const [last, setLast] = useState(() => parseCron('30 9 * * 1-5'))
  useEffect(() => {
    if (parsed.ok) setLast(parsed.ok)
  }, [parsed])

  const minute = now === null ? null : Math.floor(now / 60_000)
  const times = useMemo(() => (parsed.ok && minute !== null ? nextRuns(parsed.ok.text, zone, Date.now(), 10) : []), [parsed, zone, minute])
  const tips = parsed.ok ? advice(parsed.ok) : []
  const setField = (i: number, value: string) => setText(last.fields.map((f, k) => (k === i ? value : f.text)).join(' '))
  const fmt = useMemo(() => new Intl.DateTimeFormat('en-GB', { timeZone: zone, weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZoneName: 'short' }), [zone])

  return (
    <ToolPage id="cron" headline="Know exactly when it will run." demo={tour.on} docs={<Docs />}>
      <section className="panel mb-4" aria-label="Expression">
        <div className="flex flex-wrap items-end gap-3 p-4">
          <label className="min-w-0 flex-1 basis-72">
            <span className="label mb-1 block">Cron expression</span>
            <input className="field min-h-12 w-full font-mono text-xl" value={text} spellCheck={false} autoComplete="off" onChange={(e) => setText(e.target.value)} />
          </label>
          <label>
            <span className="label mb-1 block">Preset</span>
            <select className="field min-h-12" value={PRESETS.find(([, v]) => v === text)?.[1] ?? ''} onChange={(e) => setText(e.target.value)}>
              <option value="" disabled>Choose a schedule</option>
              {PRESETS.map(([n, v]) => <option key={v} value={v}>{n}</option>)}
            </select>
          </label>
          <CopyButton text={text} className="btn btn-main min-h-12" disabled={!parsed.ok} />
          <div className="[&>button]:min-h-12"><ShareButton state={() => ({ text, zone })} /></div>
        </div>
        <div className="space-y-2 border-t border-line p-4" role="status">
          {parsed.ok ? <p className="text-xl font-semibold">{describe(parsed.ok.text)}</p> : <Note tone="bad">{parsed.error}</Note>}
          {tips.length > 0 && <Note tone="warn"><ul className="space-y-1">{tips.map((t) => <li key={t}>{t}</li>)}</ul></Note>}
        </div>
      </section>
      <section aria-label="The week ahead" className="mb-6 min-h-[24rem]">{now !== null && <Sky cron={parsed.ok ?? last} zone={zone} now={now} next={times[0]} />}</section>
      <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
        <section className="panel min-w-0">
          <PanelHead title="Build it" />
          {FIELDS.map((f, i) => <FieldEditor key={f.name} spec={f} field={last.fields[i]} onChange={(v) => setField(i, v)} />)}
        </section>
        <section className="panel min-w-0 self-start">
          <PanelHead title="Next runs">
            <select className="field max-w-52" aria-label="Timezone" value={zone} onChange={(e) => setZone(e.target.value)}>
              {zones.map((z) => <option key={z}>{z}</option>)}
            </select>
          </PanelHead>
          {parsed.ok && now !== null && times.length === 0 ? (
            <div className="p-4"><Note tone="bad">This schedule never runs. The day does not exist in the chosen months.</Note></div>
          ) : (
            <ol className="divide-y divide-line text-sm tabular-nums">
              {times.map((t) => (
                <li key={t} className="flex flex-wrap justify-between gap-x-4 px-4 py-2.5">
                  <time dateTime={new Date(t).toISOString()}>{fmt.format(t)}</time>
                  <span className="text-soft">{relative(t, now!)}</span>
                </li>
              ))}
              {!times.length && <li className="p-4 text-soft">Run times appear here once the expression is valid.</li>}
            </ol>
          )}
        </section>
      </div>
    </ToolPage>
  )
}

function isZone(z: string) {
  try {
    new Intl.DateTimeFormat('en', { timeZone: z })
    return true
  } catch {
    return false
  }
}

function Docs() {
  return (
    <>
      <h2>Reading a cron expression</h2>
      <p>The five fields are minute, hour, day of the month, month and weekday, in that order. A <code>*</code> means every.</p>
      <ul>
        <li><code>1,15</code> lists values, <code>9-17</code> is a range and <code>*/10</code> means every tenth, starting from the lowest.</li>
        <li>Weekdays run from <code>0</code> (Sunday) to <code>6</code>. <code>7</code> also means Sunday on most systems.</li>
        <li>Names such as <code>MON</code> and <code>JAN</code>, and shortcuts such as <code>@daily</code>, work here too.</li>
      </ul>
      <h2>Crontab syntax, explained by example</h2>
      <ul>
        <li><code>*/5 * * * *</code> runs every 5 minutes. The slash means "every".</li>
        <li><code>0 9 * * 1-5</code> runs at 09:00 from Monday to Friday. The dash is a range.</li>
        <li><code>0 8,20 * * *</code> runs at 08:00 and 20:00. The comma makes a list.</li>
        <li><code>0 0 1 * *</code> runs at midnight on the first of each month.</li>
        <li><code>0 0 13 * 5</code> runs on the 13th and also on every Friday. When both day fields are set, either one is enough.</li>
      </ul>
      <p>
        It works both ways: as a cron maker, when you pick the times, and as a cron parser, when you paste a line you found. On a server, <code>crontab -e</code> opens your list of jobs. Each
        line is the schedule, a space and then the command.
      </p>
      <h2>Which timezone will my job use?</h2>
      <p>
        That depends on the scheduler, not the expression. Linux cron uses the server's timezone. GitHub Actions schedules and Vercel cron jobs use UTC.
        Kubernetes CronJobs have a <code>timeZone</code> setting. Choose the same timezone here to see the real run times.
      </p>
      <h2>Daylight saving time</h2>
      <p>
        When clocks change, some local times are skipped and others happen twice. A job set for 02:30 can be missed or run twice, depending on the
        scheduler. If that matters, schedule it in UTC or avoid 01:00 to 03:00.
      </p>
      <h2>What this tool does not cover</h2>
      <p>Quartz, Spring and AWS EventBridge add extra fields and symbols such as <code>L</code>, <code>W</code>, <code>#</code> and <code>?</code>. These are not standard cron, so they are flagged rather than guessed at.</p>
    </>
  )
}
