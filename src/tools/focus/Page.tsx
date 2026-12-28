import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { ToolPage } from '../../components/Layout'
import { markUsed, Note } from '../../components/ui'
import { download } from '../../lib/download'
import { useTour } from '../../lib/hooks'
import {
  addHabit, addTask, choose, clock, dayOf, duration, finish, fresh, lastDays, leftOf, LIMITS, mark, pause, RANGES, readDay, removeTask, sample, setMode, setSettings, settle, start, stats, streak, tick, weekday,
  type Day, type Mode, type Settings,
} from './day'

const STORE = 'openutils:focus'
/** Used until the page knows the visitor's own date. */
const SOME_DAY = '2026-01-14'
const MODES: readonly (readonly [Mode, string])[] = [['focus', 'Focus'], ['short', 'Short break'], ['long', 'Long break']]
const DEMO_STEPS = 110

/** Three soft notes. Browsers allow sound only after a click, so the context is made when a session starts. */
function chime(audio: AudioContext | undefined) {
  if (!audio) return
  void audio.resume().then(() => [523.25, 659.25, 783.99].forEach((pitch, i) => {
    const at = audio.currentTime + i * 0.28
    const tone = audio.createOscillator()
    const volume = audio.createGain()
    tone.frequency.value = pitch
    volume.gain.setValueAtTime(0, at)
    volume.gain.linearRampToValueAtTime(0.22, at + 0.03)
    volume.gain.exponentialRampToValueAtTime(0.001, at + 1.4)
    tone.connect(volume).connect(audio.destination)
    tone.start(at)
    tone.stop(at + 1.5)
  })).catch(() => {})
}

export default function FocusDashboard() {
  const [today, setToday] = useState(SOME_DAY)
  const [d, setD] = useState<Day>(() => sample(SOME_DAY))
  const [example, setExample] = useState(true)
  const [now, setNow] = useState(0)
  const [message, setMessage] = useState<{ tone: 'good' | 'bad' | 'info'; text: string } | null>(null)
  const [before, setBefore] = useState<Day | null>(null)
  const [demo, setDemo] = useState(0)
  const stage = useRef<HTMLElement>(null)
  const audio = useRef<AudioContext>(undefined)
  const live = useRef({ d, example })
  live.current = { d, example }

  const put = useCallback((next: Day) => {
    live.current = { d: next, example: false }
    setD(next)
    setExample(false)
    try {
      localStorage.setItem(STORE, JSON.stringify(next))
    } catch {
      setMessage({ tone: 'bad', text: 'This browser did not save your changes. Save a copy before you close the page.' })
    }
  }, [])
  /** A change to the visitor's own day. The first one replaces the example with a clean page. */
  const change = (fn: (d: Day) => Day) => {
    const { d, example } = live.current
    if (example) setMessage({ tone: 'info', text: 'The example is gone. This is your own day now, saved in this browser.' })
    else setMessage(null)
    setBefore(null)
    put(fn(example ? fresh() : d))
  }
  /** Ticking things off also works on the example, without keeping anything. */
  const play = (fn: (d: Day) => Day) => (live.current.example ? setD(fn(live.current.d)) : change(fn))
  /** A change that takes something away, with a way back. */
  const take = (text: string, fn: (d: Day) => Day) => {
    if (live.current.example) return setD(fn(live.current.d))
    const old = live.current.d
    put(fn(old))
    setBefore(old)
    setMessage({ tone: 'info', text })
  }

  const tour = useTour(DEMO_STEPS, 80, (i) => setDemo((i + 1) / DEMO_STEPS))

  const beat = useCallback(() => {
    const time = Date.now()
    setNow(time)
    setToday(dayOf(time))
    const { d, example } = live.current
    if (example) return
    const next = settle(d, time)
    if (next === d) return
    put(next)
    const focused = d.timer.mode === 'focus'
    if (d.settings.sound) chime(audio.current)
    if (d.settings.notify && document.visibilityState === 'hidden') {
      try {
        new Notification(focused ? 'Time for a break' : 'Ready to focus again', { body: focused ? 'That session is done and recorded.' : 'The break is over.', icon: '/favicon.svg', tag: 'openutils-focus' })
      } catch {
        /* Some phones only allow notifications from installed apps. The sound still plays. */
      }
    }
    if (focused) markUsed()
  }, [put])

  useEffect(() => {
    const time = Date.now()
    const day = dayOf(time)
    setNow(time)
    setToday(day)
    const read = () => {
      try {
        const raw = localStorage.getItem(STORE)
        return raw ? readDay(JSON.parse(raw)) : null
      } catch {
        return null
      }
    }
    const kept = read()
    if (kept) {
      const next = settle(kept, time)
      if (next !== kept) {
        put(next)
        if (next.log.length > kept.log.length) setMessage({ tone: 'good', text: 'A session finished while this page was closed. It has been recorded.' })
      } else {
        live.current = { d: kept, example: false }
        setD(kept)
        setExample(false)
      }
    } else {
      setD(sample(day))
      tour.start()
    }
    // Another tab changed something: follow it, so both always show the same timer.
    const other = (e: StorageEvent) => {
      if (e.key !== STORE) return
      const next = read()
      if (next) (live.current = { d: next, example: false }, setD(next), setExample(false))
    }
    const wake = () => document.visibilityState === 'visible' && beat()
    window.addEventListener('storage', other)
    document.addEventListener('visibilitychange', wake)
    return () => {
      window.removeEventListener('storage', other)
      document.removeEventListener('visibilitychange', wake)
      void audio.current?.close().catch(() => {})
    }
  }, [])

  const running = d.timer.endAt !== null
  useEffect(() => {
    if (!running) return
    const w = new Worker(new URL('./ticker.ts', import.meta.url), { type: 'module' })
    w.onmessage = beat
    return () => w.terminate()
  }, [running, beat])

  const toggle = () => {
    if (!audio.current && typeof AudioContext !== 'undefined') audio.current = new AudioContext()
    const time = Date.now()
    setNow(time)
    change((x) => (x.timer.endAt === null ? start(x, time) : pause(x, time)))
  }
  const toggler = useRef(toggle)
  toggler.current = toggle
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== ' ' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || (e.target !== document.body && e.target !== stage.current)) return
      e.preventDefault()
      toggler.current()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])

  // While the demo plays, it runs a whole session in a few seconds. Nothing is recorded.
  const t = d.timer
  const left = tour.on ? t.total * (1 - demo) : leftOf(t, now)
  const done = t.total ? 1 - left / t.total : 0
  const night = t.mode === 'focus' ? done : 1 - done
  const face = clock(left)
  const task = d.tasks.find((x) => x.id === t.task)
  const begun = t.startedAt !== null
  const caption = t.mode === 'focus' ? (task?.text ?? 'Pick a task, or just begin') : t.mode === 'long' ? 'Take a long break. You earned it.' : 'Look at something far away'

  const title = useRef('')
  useEffect(() => {
    title.current ||= document.title
    document.title = running ? `${face} ${t.mode === 'focus' ? (task?.text ?? 'Focus') : 'Break'}` : title.current
  }, [running, face, t.mode, task?.text])
  useEffect(() => () => void (title.current && (document.title = title.current)), [])

  const askNotify = async (on: boolean) => {
    if (!on) return change((x) => setSettings(x, { notify: false }))
    const allowed = 'Notification' in window && (await Notification.requestPermission().catch(() => 'denied')) === 'granted'
    if (allowed) change((x) => setSettings(x, { notify: true }))
    else setMessage({ tone: 'bad', text: 'This browser does not allow notifications from this site. You can change that in its site settings.' })
  }
  const load = async (file: File | undefined) => {
    if (!file) return
    try {
      const next = readDay(JSON.parse(await file.text()))
      if (!next) return setMessage({ tone: 'bad', text: `${file.name} is not a copy saved from this page.` })
      const old = live.current.example ? null : live.current.d
      put(settle(next, Date.now()))
      setBefore(old)
      setMessage({ tone: 'good', text: `Opened ${file.name}.` })
    } catch {
      setMessage({ tone: 'bad', text: `${file.name} is not a JSON file this page can read.` })
    }
  }

  const open = d.tasks.filter((x) => !x.done)
  const closed = d.tasks.filter((x) => x.done === today)
  const older = d.tasks.length - open.length - closed.length
  const spent = useMemo(() => {
    const m = new Map<string, number>()
    for (const s of d.log) m.set(s.task, (m.get(s.task) ?? 0) + 1)
    return m
  }, [d.log])

  return (
    <ToolPage id="focus" headline="Start the timer. Let the noise set." demo={tour.on} docs={<Docs />}>
      <section ref={stage} aria-label="Timer" tabIndex={-1} className="horizon">
        <Scene face={face} caption={caption} />
        <div aria-hidden="true" className="night" data-smooth={running && !tour.on ? '' : undefined} style={{ clipPath: `inset(${((1 - night) * 100).toFixed(3)}% 0 0 0)` }}><Scene face={face} caption={caption} /></div>
        <div className="absolute inset-x-4 top-4 flex flex-wrap items-center gap-2 sm:inset-x-6 sm:top-5">
          <div role="group" aria-label="Timer type" className="flex rounded-lg bg-white p-1 shadow-sm">
            {MODES.map(([id, name]) => (
              <button key={id} type="button" aria-pressed={t.mode === id} disabled={running} onClick={() => play((x) => setMode(x, id))} className="min-h-9 rounded-md px-3 text-sm font-semibold text-[#33465c] hover:text-[#04182b] disabled:hover:text-[#33465c] aria-pressed:bg-[#04182b] aria-pressed:text-white">{name}</button>
            ))}
          </div>
          <button type="button" className="ml-auto min-h-11 rounded-lg bg-white px-3 text-sm font-semibold text-[#04182b] shadow-sm max-sm:hidden" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : stage.current?.requestFullscreen())?.catch(() => {})}>Full screen</button>
        </div>
        <div className="absolute inset-x-4 bottom-4 flex flex-wrap items-center gap-2 sm:inset-x-6 sm:bottom-6">
          <button type="button" onClick={toggle} className="min-h-14 min-w-36 rounded-lg bg-[#ffb21a] px-7 text-xl font-extrabold text-[#241500] shadow-sm hover:bg-[#ffc44d]">{running ? 'Pause' : begun ? 'Go on' : 'Start'}</button>
          {begun && <button type="button" className="min-h-14 rounded-lg bg-white px-5 font-semibold text-[#04182b] shadow-sm" onClick={() => { const time = Date.now(); const n = d.log.length; change((x) => finish(x, time)); if (finish(d, time).log.length > n) markUsed() }}>{t.mode === 'focus' ? 'Finish early' : 'End break'}</button>}
          <p className="ml-auto flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-sm font-semibold text-[#04182b] shadow-sm max-sm:hidden">
            <span aria-hidden="true" className="flex gap-1">{Array.from({ length: d.settings.every }, (_, i) => <span key={i} className={`size-2.5 rounded-full border-2 border-[#04182b] ${i < t.round ? 'bg-[#04182b]' : ''}`} />)}</span>
            {Math.min(t.round, d.settings.every)} of {d.settings.every} until a long break
          </p>
        </div>
      </section>

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        {example && <p className="text-sm text-(--stage-ink)">These tasks, habits and numbers are an example.</p>}
        {example && <button type="button" className="btn" onClick={() => change((x) => x)}>Start my own day</button>}
        {message && <div className="max-w-2xl"><Note tone={message.tone}>{message.text}{before && <> <button type="button" className="font-semibold underline underline-offset-2" onClick={() => (put(before), setBefore(null), setMessage(null))}>Undo</button></>}</Note></div>}
      </div>

      <div className="mt-4 grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
        <section className="panel" aria-label="Tasks">
          <div className="px-5 pt-5"><h2 className="text-xl font-bold">Tasks</h2><p className="mt-0.5 text-sm text-soft">Click a task to focus on it.</p></div>
          <Adder label="New task" button="Add" max={200} disabled={d.tasks.length >= LIMITS.tasks} onAdd={(text) => change((x) => addTask(x, text))} />
          <ul className="border-t border-line">
            {[...open, ...closed].map((x) => (
              <li key={x.id} className={`flex items-center gap-1 border-b border-line pr-2 pl-5 last:border-0 ${t.task === x.id ? 'bg-wash' : ''}`}>
                <input type="checkbox" aria-label={`Done: ${x.text}`} className="size-5 shrink-0 accent-(--accent)" checked={!!x.done} onChange={() => play((y) => tick(y, x.id, today))} />
                <button type="button" aria-pressed={t.task === x.id} disabled={!!x.done} onClick={() => play((y) => choose(y, x.id))} className={`min-h-12 min-w-0 flex-1 px-3 py-2 text-left break-words -outline-offset-2 ${x.done ? 'text-soft line-through' : t.task === x.id ? 'font-bold' : 'font-medium'}`}>{x.text}</button>
                {!!spent.get(x.id) && <span className="shrink-0 text-sm text-soft">{spent.get(x.id)} {spent.get(x.id) === 1 ? 'session' : 'sessions'}</span>}
                <Remove what={x.text} onClick={() => take(`Deleted ${x.text}.`, (y) => removeTask(y, x.id))} />
              </li>
            ))}
            {!open.length && !closed.length && <li className="px-5 py-4 text-soft">Nothing here yet. What is the one thing that would make today a good day?</li>}
          </ul>
          {older > 0 && <p className="flex flex-wrap items-center gap-3 border-t border-line px-5 py-3 text-sm text-soft">{older} finished before today <button type="button" className="btn" onClick={() => take(`Cleared ${older} finished ${older === 1 ? 'task' : 'tasks'}.`, (y) => ({ ...y, tasks: y.tasks.filter((x) => !x.done || x.done === today) }))}>Clear them</button></p>}
        </section>

        <Habits d={d} today={today} onAdd={(name) => change((x) => addHabit(x, name))} onMark={(id, day) => play((x) => mark(x, id, day))} onRemove={(id, name) => take(`Deleted ${name}.`, (x) => ({ ...x, habits: x.habits.filter((h) => h.id !== id) }))} />
      </div>

      <Numbers d={d} today={today} />

      <details className="panel mt-5">
        <summary className="flex min-h-14 items-center px-5 text-lg font-bold -outline-offset-2 hover:bg-sunk">Settings and backup</summary>
        <div className="flex flex-wrap gap-x-5 gap-y-4 border-t border-line p-5">
          {([['focus', 'Focus, minutes'], ['short', 'Short break'], ['long', 'Long break'], ['every', 'Sessions before a long break'], ['goal', 'Daily goal, minutes']] as const).map(([k, name]) => (
            <Amount key={k} name={name} value={d.settings[k]} range={RANGES[k]} onChange={(v) => change((x) => setSettings(x, { [k]: v }))} />
          ))}
        </div>
        <div className="flex flex-wrap gap-x-7 gap-y-3 px-5 pb-5 text-sm">
          <Check label="Play a sound when time is up" value={d.settings.sound} onChange={(sound) => change((x) => setSettings(x, { sound }))} />
          <Check label="Show a notification" value={d.settings.notify} onChange={(v) => void askNotify(v)} />
          <Check label="Start the next part by itself" value={d.settings.auto} onChange={(auto) => change((x) => setSettings(x, { auto } as Partial<Settings>))} />
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t border-line p-5">
          <button type="button" className="btn" disabled={example} onClick={() => (download(`focus-${today}.json`, JSON.stringify(d, null, 2), 'application/json'), markUsed())}>Save a copy</button>
          <label className="btn cursor-pointer focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-(--accent)">Open a copy<input type="file" accept=".json,application/json" className="sr-only" onChange={(e) => { void load(e.target.files?.[0]); e.target.value = '' }} /></label>
          <button type="button" className="btn" disabled={example} onClick={() => take('Everything on this page was deleted.', () => fresh())}>Delete everything</button>
        </div>
      </details>
    </ToolPage>
  )
}

/** Drawn twice in the same place, once by day and once by night. The night one is uncovered from below. */
const Scene = ({ face, caption }: { face: string; caption: string }) => (
  <div className="scene">
    <span aria-hidden="true" className="orb" />
    <p className="caption">{caption}</p>
    <p role="timer" aria-label="Time left" className="face" data-long={face.length > 5 || undefined}>{face}</p>
  </div>
)

const Remove = ({ what, onClick }: { what: string; onClick: () => void }) => (
  <button type="button" aria-label={`Delete ${what}`} onClick={onClick} className="grid size-10 shrink-0 place-items-center rounded text-soft hover:bg-sunk hover:text-ink">
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
  </button>
)

function Adder({ label, button, max, disabled, onAdd }: { label: string; button: string; max: number; disabled: boolean; onAdd: (text: string) => void }) {
  const [text, setText] = useState('')
  const add = (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return
    onAdd(text)
    setText('')
  }
  return (
    <form className="flex gap-2 p-5 pt-3" onSubmit={add}>
      <input aria-label={label} placeholder={label} maxLength={max} className="field min-h-11 min-w-0 flex-1 text-base" value={text} onChange={(e) => setText(e.target.value)} />
      <button type="submit" className="btn min-h-11" disabled={disabled}>{button}</button>
    </form>
  )
}

function Habits({ d, today, onAdd, onMark, onRemove }: { d: Day; today: string; onAdd: (name: string) => void; onMark: (id: string, day: string) => void; onRemove: (id: string, name: string) => void }) {
  const week = lastDays(today, 7)
  return (
    <section className="panel" aria-label="Habits">
      <div className="px-5 pt-5"><h2 className="text-xl font-bold">Habits</h2><p className="mt-0.5 text-sm text-soft">The last seven days, ending today.</p></div>
      <Adder label="New habit" button="Add" max={60} disabled={d.habits.length >= LIMITS.habits} onAdd={onAdd} />
      <ul className="border-t border-line">
        {d.habits.map((h) => {
          const row = streak(h.days, today)
          return (
            <li key={h.id} className="border-b border-line py-2.5 pr-2 pl-5 last:border-0">
              <div className="flex items-center"><p className="min-w-0 flex-1 font-medium break-words">{h.name}</p><span className="text-sm text-soft">{row > 1 ? `${row} days in a row` : ''}</span><Remove what={h.name} onClick={() => onRemove(h.id, h.name)} /></div>
              <div className="mt-0.5 grid grid-cols-7 gap-1.5 pr-3">
                {week.map((day) => {
                  const on = h.days.includes(day)
                  return (
                    <button key={day} type="button" aria-pressed={on} aria-label={`${h.name}, ${day === today ? 'today' : weekday(day, 'long')}`} onClick={() => onMark(h.id, day)} className={`min-h-10 rounded-md border text-sm font-semibold ${on ? 'border-accent bg-accent text-on-accent' : 'border-line text-soft hover:border-accent'} ${day === today ? 'outline-2 outline-offset-2 outline-(--line)' : ''}`}>{weekday(day).slice(0, 2)}</button>
                  )
                })}
              </div>
            </li>
          )
        })}
        {!d.habits.length && <li className="px-5 py-4 text-soft">Add one small thing you want to do every day. One is plenty.</li>}
      </ul>
    </section>
  )
}

function Numbers({ d, today }: { d: Day; today: string }) {
  const s = useMemo(() => stats(d, today), [d.log, today])
  const [at, setAt] = useState<number | null>(null)
  const { goal } = d.settings
  const top = Math.max(goal * 1.15, ...s.days.map((x) => x.minutes))
  const seen = at === null ? null : s.days[at]
  const most = Math.max(1, ...s.tasks.map((x) => x.minutes))
  const share = Math.min(1, s.today.minutes / goal)
  const nice = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
  return (
    <section className="panel mt-5 grid gap-x-12 gap-y-8 p-5 lg:grid-cols-[17rem_1fr] lg:p-7" aria-label="Your focus">
      <div>
        <h2 className="text-xl font-bold">Your focus</h2>
        <p className="mt-4 text-5xl font-extrabold tracking-tight">{duration(s.today.minutes)}</p>
        <p className="mt-1 text-sm text-soft">today, of a goal of {duration(goal)}</p>
        <div role="progressbar" aria-label="Daily goal" aria-valuenow={Math.round(share * 100)} aria-valuemin={0} aria-valuemax={100} className="mt-3 h-2.5 overflow-hidden rounded-full bg-wash"><div className="h-full rounded-full bg-accent" style={{ width: `${share * 100}%` }} /></div>
        <p className="mt-2 text-sm">{s.today.minutes >= goal ? 'Goal reached. The rest is a bonus.' : `${duration(goal - s.today.minutes)} to go`}</p>
        <dl className="mt-6 flex gap-9">
          {[[duration(s.week), 'in seven days'], [String(s.streak), s.streak === 1 ? 'day in a row' : 'days in a row']].map(([n, what]) => <div key={what} className="flex flex-col-reverse justify-end"><dt className="text-sm text-soft">{what}</dt><dd className="text-2xl font-bold">{n}</dd></div>)}
        </dl>
      </div>
      <div className="min-w-0">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4"><h3 className="font-semibold">Focus time a day, last two weeks</h3><p className="text-sm text-soft">{seen ? <><strong className="text-ink">{duration(seen.minutes)}</strong> on {nice(seen.day)}, {seen.sessions} {seen.sessions === 1 ? 'session' : 'sessions'}</> : 'Point at a day for details'}</p></div>
        <div className="relative mt-4 h-40 border-b border-soft" onPointerLeave={() => setAt(null)}>
          <div className="absolute inset-x-0 border-t border-dashed border-soft" style={{ bottom: `${(goal / top) * 100}%` }}><span className="absolute right-0 bottom-0.5 bg-panel pl-2 text-sm text-soft">Goal</span></div>
          <div className="absolute inset-0 flex">
            {s.days.map((x, i) => (
              <div key={x.day} className="flex h-full min-w-0 flex-1 items-end justify-center px-0.5" onPointerEnter={() => setAt(i)} onPointerDown={() => setAt(i)}>
                <div className={`w-full max-w-6 rounded-t ${at === i ? 'bg-ink' : 'bg-accent'}`} style={{ height: x.minutes ? `max(3px, ${(x.minutes / top) * 100}%)` : 0 }} />
              </div>
            ))}
          </div>
        </div>
        <div aria-hidden="true" className="mt-1.5 flex text-center text-sm text-soft">{s.days.map((x) => <span key={x.day} className={`min-w-0 flex-1 ${x.day === today ? 'font-bold text-ink' : ''}`}>{weekday(x.day).slice(0, 1)}</span>)}</div>
        {s.tasks.length > 0 && (
          <>
            <h3 className="mt-7 font-semibold">Where it went</h3>
            <ul className="mt-3 space-y-2.5">
              {s.tasks.slice(0, 5).map((x) => (
                <li key={x.name} className="grid items-center gap-x-4 gap-y-1 text-sm sm:grid-cols-[14rem_1fr_6rem]">
                  <span className="truncate font-medium">{x.name || 'No task'}</span>
                  <span className="h-2.5"><span className="block h-full rounded-r bg-accent" style={{ width: `${(x.minutes / most) * 100}%` }} /></span>
                  <span className="text-soft sm:text-right">{duration(x.minutes)}</span>
                </li>
              ))}
            </ul>
          </>
        )}
        <details className="mt-6 text-sm">
          <summary className="min-h-8 font-semibold">Show as a table</summary>
          <table className="mt-2 w-full max-w-md text-left"><thead className="text-soft"><tr><th className="py-1.5 font-medium">Day</th><th className="py-1.5 font-medium">Focus</th><th className="py-1.5 font-medium">Sessions</th></tr></thead>
            <tbody>{[...s.days].reverse().map((x) => <tr key={x.day} className="border-t border-line"><th className="py-1.5 font-medium">{nice(x.day)}</th><td>{duration(x.minutes)}</td><td>{x.sessions}</td></tr>)}</tbody>
          </table>
        </details>
      </div>
    </section>
  )
}

const Check = ({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) => (
  <label className="flex min-h-8 items-center gap-2"><input type="checkbox" className="size-4 accent-(--accent)" checked={value} onChange={(e) => onChange(e.target.checked)} />{label}</label>
)

/** A number that is applied when the field is left, so half-typed values never reach the timer. */
function Amount({ name, value, range, onChange }: { name: string; value: number; range: readonly [number, number]; onChange: (v: number) => void }): ReactNode {
  const [text, setText] = useState<string | null>(null)
  const apply = () => {
    const n = Math.round(Number(text))
    if (text !== null && text.trim() && Number.isFinite(n)) {
      const v = Math.min(range[1], Math.max(range[0], n))
      if (v !== value) onChange(v)
    }
    setText(null)
  }
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-soft">{name}</span>
      <input type="number" inputMode="numeric" min={range[0]} max={range[1]} className="field w-28" value={text ?? value} onChange={(e) => setText(e.target.value)} onBlur={apply} onKeyDown={(e) => e.key === 'Enter' && apply()} />
    </label>
  )
}

function Docs() {
  return (
    <>
      <h2>How to use it</h2>
      <ul>
        <li>Write down one task and press Start. Night rises as the session goes on.</li>
        <li>When it is fully dark, take a short break and watch the day come back.</li>
        <li>After four sessions, take a longer break. You can change every length in the settings.</li>
        <li>Press <code>Space</code> to start or pause when no field or button is selected.</li>
      </ul>
      <p>This way of working is known as the Pomodoro Technique, which Francesco Cirillo came up with in the late 1980s using a kitchen timer shaped like a tomato.</p>
      <h2>As a study timer</h2>
      <p>
        Before you sit down, turn the chapter into a short task list: read, make notes, test yourself. Give each one a session. Use the breaks to stand up and look at something
        far away, not at another screen.
      </p>
      <h2>Do I need an app?</h2>
      <p>No. Most productivity apps want an account before the first minute starts. This one is a web page: open it and press Start.</p>
      <h2>Does the timer keep going in another tab?</h2>
      <p>
        Yes. It works from the time on your clock, so it stays right in a background tab or after a reload. If you close the page, the session is
        recorded the next time you open it, but nothing can ring while the page is closed.
      </p>
      <h2>What counts as focus time?</h2>
      <p>
        Only the minutes that really passed. "Finish early" records what you did, a pause is not counted, and anything under a minute is ignored. A session belongs to the
        day it began.
      </p>
      <h2>Where is all this kept?</h2>
      <p>
        In this browser, on this device. Nobody else can see it. Clearing your browsing data deletes it, so save a copy now and then. You can open that copy in another
        browser.
      </p>
      <h2>When it does not work</h2>
      <p>
        Some work does not fit in 25 minutes. If you are in the middle of something good when the time runs out, make the sessions longer. If you cannot start at all, make
        the first one five minutes.
      </p>
    </>
  )
}
