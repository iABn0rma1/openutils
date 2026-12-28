import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Editor } from '../../components/Editor'
import { ToolPage } from '../../components/Layout'
import { CopyButton, Note, PanelHead, ShareButton } from '../../components/ui'
import { useDebounced, useTour } from '../../lib/hooks'
import { readShare } from '../../lib/share'
import { CancelledError, TimedWorker, TimeoutError } from '../../lib/timedWorker'
import { explain, type Line } from './explain'
import { MAX_HITS, type Case, type Job, type Report } from './run'
import { templates, type Template } from './templates'

const FLAGS = [
  ['g', 'All matches'], ['i', 'Ignore case'], ['m', '^ and $ match lines'], ['s', '. matches line breaks'], ['u', 'Unicode'], ['y', 'Sticky'],
] as const
const TIMEOUT = 1500
const LIST_LIMIT = 200

type Outcome = { report?: Report; error?: string }

/** Runs the pattern off the main thread and stops it if it takes too long. */
function useRegex(job: Job): Outcome {
  const [outcome, setOutcome] = useState<Outcome>({})
  const runner = useRef<TimedWorker<Job, Report>>(null)
  useEffect(() => () => runner.current?.stop(), [])
  useEffect(() => {
    if (!job.source) return setOutcome({})
    const r = (runner.current ??= new TimedWorker(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), TIMEOUT))
    r.run(job).then(
      (report) => setOutcome({ report }),
      (e: Error) => {
        if (e instanceof CancelledError) return
        setOutcome({
          error: e instanceof TimeoutError
            ? 'Stopped after 1.5 seconds. This pattern backtracks too much on this text, which can freeze a server. Look for nested repeats such as (a+)+.'
            : e.message,
        })
      },
    )
    return () => r.cancel()
  }, [job])
  return outcome
}

const toCases = (pass: string, fail: string): Case[] =>
  [[pass, true] as const, [fail, false] as const].flatMap(([s, shouldMatch]) => s.split('\n').filter(Boolean).map((text) => ({ text, shouldMatch })))

export default function RegexPlayground() {
  const first = templates[0]
  const [source, setSource] = useState(first.source)
  const [flags, setFlags] = useState(first.flags)
  const [text, setText] = useState(first.text)
  const [replacement, setReplacement] = useState(first.replacement)
  const [pass, setPass] = useState(first.pass.join('\n'))
  const [fail, setFail] = useState(first.fail.join('\n'))

  // The demo types a few patterns, so people see matches light up before they touch anything.
  const typing = useRef<{ timer: ReturnType<typeof setInterval>; full: string } | null>(null)
  const [demo, setDemo] = useState(false)
  const finish = useCallback(() => {
    if (!typing.current) return
    clearInterval(typing.current.timer)
    setSource(typing.current.full)
    typing.current = null
  }, [])
  const tour = useTour(3, 5200, (i) => {
    const t = templates[[1, 4, 0][i]]
    load(t)
    setSource('')
    let n = 0
    const timer = setInterval(() => {
      if (++n >= t.source.length) finish()
      else setSource(t.source.slice(0, n))
    }, 45)
    typing.current = { timer, full: t.source }
    setDemo(true)
  })
  useEffect(() => {
    // Anyone who takes over gets the whole pattern at once, never half of it.
    const events = ['pointerdown', 'keydown', 'focusin'] as const
    const stop = () => (finish(), setDemo(false))
    events.forEach((e) => window.addEventListener(e, stop, true))
    return () => {
      events.forEach((e) => window.removeEventListener(e, stop, true))
      clearInterval(typing.current?.timer)
    }
  }, [finish])

  useEffect(() => {
    const s = readShare(['source', 'flags', 'text', 'replacement', 'pass', 'fail'] as const)
    if (!s) return tour.start()
    setSource(s.source ?? '')
    setFlags([...new Set(s.flags ?? '')].filter((f) => FLAGS.some(([x]) => x === f)).join(''))
    setText(s.text ?? '')
    setReplacement(s.replacement ?? '')
    setPass(s.pass ?? '')
    setFail(s.fail ?? '')
  }, [])

  const load = (t: Template) => {
    setSource(t.source)
    setFlags(t.flags)
    setText(t.text)
    setReplacement(t.replacement)
    setPass(t.pass.join('\n'))
    setFail(t.fail.join('\n'))
  }

  const live = useMemo<Job>(() => ({ source, flags, text, replacement, cases: toCases(pass, fail) }), [source, flags, text, replacement, pass, fail])
  const job = useDebounced(live, 120)
  const { report, error } = useRegex(job)
  const lines = useMemo<Line[] | null>(() => {
    try {
      return source ? explain(source, flags) : []
    } catch {
      return null
    }
  }, [source, flags])
  // Positions belong to the text the pattern ran on, so skip them while typing.
  const marks = useMemo(
    () => (job.text === text ? (report?.hits ?? []).map((h, i) => ({ from: h.index, to: h.index + h.text.length, className: `cm-hit-${i % 2}` })) : []),
    [report, job.text, text],
  )
  const literal = `/${source.replace(/(^|[^\\])((?:\\\\)*)\//g, '$1$2\\/')}/${flags}`

  return (
    <ToolPage id="regex" headline="Watch the pattern find its words." demo={tour.on} docs={<Docs />}>
      <section className="panel mb-4" aria-label="Pattern">
        <div className="flex flex-wrap items-end gap-3 p-3">
          <label className="min-w-0 flex-1 basis-80">
            <span className="label mb-1 block">Pattern</span>
            <input className="field min-h-11 w-full font-mono text-base" value={source} spellCheck={false} autoCapitalize="off" autoComplete="off" onChange={(e) => setSource(e.target.value)} />
          </label>
          <label>
            <span className="label mb-1 block">Start from</span>
            <select className="field min-h-11" value="" onChange={(e) => load(templates[Number(e.target.value)])}>
              <option value="" disabled>Choose a template</option>
              {templates.map((t, i) => <option key={t.name} value={i}>{t.name}</option>)}
            </select>
          </label>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line p-3">
          <fieldset className="flex flex-wrap gap-x-5 gap-y-1">
            <legend className="sr-only">Flags</legend>
            {FLAGS.map(([f, name]) => (
              <label key={f} className="flex min-h-8 items-center gap-1.5 text-sm">
                <input type="checkbox" className="size-4 accent-(--accent)" checked={flags.includes(f)} onChange={(e) => setFlags(e.target.checked ? FLAGS.map(([x]) => x).filter((x) => x === f || flags.includes(x)).join('') : flags.replace(f, ''))} />
                <code className="font-mono font-bold">{f}</code> {name}
              </label>
            ))}
          </fieldset>
          <div className="flex gap-2">
            <CopyButton text={literal} label="Copy as /regex/" disabled={!source} />
            <ShareButton state={() => ({ source, flags, text, replacement, pass, fail })} />
          </div>
        </div>
        {error && !(demo && typing.current) && <div className="border-t border-line p-3"><Note tone="bad">{error}</Note></div>}
      </section>

      <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
        <div className="min-w-0 space-y-4">
          <section className="panel">
            <PanelHead title="Test text">
              <p className="text-sm text-soft" role="status">
                {report && (report.hits.length === 0 ? 'No matches' : report.hits.length === 1 ? '1 match' : `${report.more ? `First ${MAX_HITS}` : report.hits.length} matches`)}
              </p>
            </PanelHead>
            <Editor value={text} onChange={setText} label="Text to test the pattern on" marks={marks} className="big-text h-56" />
          </section>
          <section className="panel">
            <PanelHead title="Matches" />
            <ol className="max-h-80 divide-y divide-line overflow-auto text-sm">
              {report?.hits.slice(0, LIST_LIMIT).map((h, i) => (
                <li key={i} className="px-3 py-2">
                  <p className="flex gap-3">
                    <span className="font-mono break-all whitespace-pre-wrap">{h.text || <em className="font-sans text-soft">Empty match</em>}</span>
                    <span className="ml-auto shrink-0 text-soft">at {h.index}</span>
                  </p>
                  {h.groups.length > 0 && (
                    <dl className="mt-1 flex flex-wrap gap-x-5 gap-y-0.5 text-soft">
                      {h.groups.map((g) => (
                        <div key={g.name} className="flex gap-1.5">
                          <dt>{/^\d+$/.test(g.name) ? `Group ${g.name}` : g.name}:</dt>
                          <dd className="font-mono break-all text-ink">{g.text === undefined ? <em className="font-sans text-soft">not matched</em> : g.text || <em className="font-sans text-soft">empty</em>}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </li>
              ))}
              {(report?.hits.length ?? 0) > LIST_LIMIT && <li className="p-3 text-soft">Showing the first {LIST_LIMIT}.</li>}
              {!report?.hits.length && <li className="p-3 text-soft">Matches and their groups appear here.</li>}
            </ol>
          </section>
          <section className="panel">
            <PanelHead title="Replace"><CopyButton label="Copy result" disabled={!report} text={report?.replaced ?? ''} /></PanelHead>
            <div className="space-y-3 p-3">
              <input aria-label="Replacement" className="field w-full font-mono" value={replacement} spellCheck={false} placeholder="$1, $<name> or $& for the whole match" onChange={(e) => setReplacement(e.target.value)} />
              <pre className="max-h-48 overflow-auto rounded-md bg-sunk p-3 font-mono text-[13px] whitespace-pre-wrap" aria-label="Replacement result">{report?.replaced}</pre>
            </div>
          </section>
        </div>
        <div className="min-w-0 space-y-4">
          <section className="panel">
            <PanelHead title="What it does" />
            {lines === null ? <p className="p-3 text-sm text-soft">Fix the pattern to see an explanation.</p> : (
              <ul className="max-h-[28rem] space-y-1.5 overflow-auto p-3 text-sm">
                {lines.map((l, i) => (
                  <li key={i} className="flex gap-3" style={{ paddingLeft: Math.min(l.depth, 6) * 14 }}>
                    <code className="max-w-[45%] shrink-0 self-start truncate rounded bg-sunk px-1.5 py-0.5 font-mono text-[13px]" title={l.raw}>{l.raw || ' '}</code>
                    <span className="pt-0.5">{l.text}</span>
                  </li>
                ))}
                {!lines.length && <li className="text-soft">Type a pattern to see it explained.</li>}
              </ul>
            )}
          </section>
          <section className="panel">
            <PanelHead title="Test cases">
              <p className="text-sm text-soft" role="status">{report && job.cases.length > 0 && `${job.cases.filter((c, i) => c.shouldMatch === report.cases[i]).length} of ${job.cases.length} pass`}</p>
            </PanelHead>
            <div className="grid gap-3 p-3 sm:grid-cols-2">
              {([['Should match', pass, setPass], ['Should not match', fail, setFail]] as const).map(([name, v, set]) => (
                <label key={name}>
                  <span className="mb-1 block text-sm font-medium">{name}</span>
                  <textarea className="field block h-24 w-full resize-y py-2 font-mono text-[13px]" value={v} spellCheck={false} placeholder="One per line" onChange={(e) => set(e.target.value)} />
                </label>
              ))}
            </div>
            {report && job.cases.length > 0 && (
              <ul className="max-h-56 divide-y divide-line overflow-auto border-t border-line text-sm">
                {job.cases.map((c, i) => {
                  const ok = c.shouldMatch === report.cases[i]
                  return (
                    <li key={i} className="flex gap-3 px-3 py-1.5">
                      <span className={`w-10 shrink-0 font-semibold ${ok ? 'text-good' : 'text-bad'}`}>{ok ? 'Pass' : 'Fail'}</span>
                      <span className="min-w-0 font-mono break-all whitespace-pre-wrap">{c.text}</span>
                      {!ok && <span className="ml-auto shrink-0 text-soft">{c.shouldMatch ? 'did not match' : 'matched'}</span>}
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        </div>
      </div>
    </ToolPage>
  )
}

function Docs() {
  return (
    <>
      <h2>Which regex flavor is this?</h2>
      <p>
        Patterns run on your browser's own JavaScript engine, so results match Chrome, Node.js and other JavaScript code exactly. Python,
        PCRE and Go are close but not identical. Python writes named groups as <code>(?P&lt;name&gt;...)</code>, and Go has no lookaheads or
        backreferences.
      </p>
      <h2>Patterns that hang</h2>
      <p>
        Some patterns take exponentially longer as the text grows. <code>^(a+)+$</code> against 30 letters and an exclamation mark can freeze a server.
        Here, patterns run in the background and stop after 1.5 seconds, so you find out before production does. To fix one, avoid
        repeating a group that already repeats.
      </p>
      <h2>Regex cheat sheet</h2>
      <ul>
        <li><code>\d</code> digit, <code>\w</code> letter, digit or underscore, <code>\s</code> whitespace. Capitals mean the opposite.</li>
        <li><code>*</code> any number, <code>+</code> one or more, <code>?</code> optional, <code>{'{2,5}'}</code> between 2 and 5. Add <code>?</code> to take as few as possible.</li>
        <li><code>^</code> start, <code>$</code> end, <code>\b</code> edge of a word.</li>
        <li><code>(...)</code> capture, <code>(?:...)</code> group only, <code>(?=...)</code> followed by, <code>(?&lt;=...)</code> preceded by.</li>
      </ul>
      <h2>Email validation with a regex</h2>
      <p>
        Keep it loose. <code>{'^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$'}</code> catches missing parts and stray spaces without turning away real addresses. No pattern can tell you that a mailbox
        exists; only sending a message does.
      </p>
      <h2>The same check in JavaScript</h2>
      <p>
        <code>/^\d+$/.test(text)</code> gives true or false. Avoid the <code>g</code> flag there: a RegExp with <code>g</code> remembers where it stopped, so the next call may start in the
        middle and miss.
      </p>
      <h2>Use the checker before you ship</h2>
      <p>Paste lines that must match and lines that must not. The regex checker marks each one as pass or fail while you edit the pattern.</p>
      <h2>Test cases check for a match anywhere</h2>
      <p>To require the whole line to match, wrap the pattern in <code>^</code> and <code>$</code>.</p>
    </>
  )
}
