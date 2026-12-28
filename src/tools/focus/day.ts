export type Mode = 'focus' | 'short' | 'long'
export interface Settings { focus: number; short: number; long: number; /** Sessions before a long break. */ every: number; /** Minutes of focus a day. */ goal: number; sound: boolean; notify: boolean; auto: boolean }
export interface Timer {
  mode: Mode
  /** Milliseconds for this session, fixed once it starts, so changing a setting does not bend it. */
  total: number
  left: number
  /** When it will reach zero, or null while it stands still. */
  endAt: number | null
  /** When it was first started. Also names the session, so two tabs never record it twice. */
  startedAt: number | null
  /** Focus sessions finished since the last long break. */
  round: number
  task: string
}
export interface Task { id: string; text: string; /** The day it was finished, or empty. */ done: string }
export interface Habit { id: string; name: string; days: string[] }
export interface Session { id: number; day: string; minutes: number; task: string; name: string }
export interface Day { settings: Settings; timer: Timer; tasks: Task[]; habits: Habit[]; log: Session[] }

export const LIMITS = { tasks: 300, habits: 20, log: 5000, days: 1500 }
export const RANGES = { focus: [1, 180], short: [1, 60], long: [1, 90], every: [2, 12], goal: [5, 960] } as const
const MINUTE = 60_000

// Days are written as 2026-12-28 in the visitor's own time, and all day arithmetic works on that text.
export const dayOf = (time: number) => { const d = new Date(time); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
export const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10)
export const lastDays = (today: string, n: number) => Array.from({ length: n }, (_, i) => addDays(today, i - n + 1))
export const weekday = (day: string, style: 'short' | 'long' = 'short') => new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', { weekday: style, timeZone: 'UTC' })

const lengthOf = (s: Settings, mode: Mode) => s[mode] * MINUTE
const ready = (s: Settings, mode: Mode, round: number, task: string): Timer => ({ mode, total: lengthOf(s, mode), left: lengthOf(s, mode), endAt: null, startedAt: null, round, task })

const SETTINGS: Settings = { focus: 25, short: 5, long: 15, every: 4, goal: 100, sound: true, notify: false, auto: false }
export const fresh = (): Day => ({ settings: SETTINGS, timer: ready(SETTINGS, 'focus', 0, ''), tasks: [], habits: [], log: [] })

export const leftOf = (t: Timer, now: number) => (t.endAt === null ? t.left : Math.min(t.total, Math.max(0, t.endAt - now)))
/** Minutes and seconds. It rounds up, so a session starts at 25:00 and shows 00:00 only when it is over. */
export function clock(ms: number): string {
  const s = Math.ceil(ms / 1000)
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

export function start(d: Day, now: number): Day {
  const t = d.timer
  return t.endAt !== null ? d : { ...d, timer: { ...t, endAt: now + t.left, startedAt: t.startedAt ?? now } }
}
export const pause = (d: Day, now: number): Day => (d.timer.endAt === null ? d : { ...d, timer: { ...d.timer, left: leftOf(d.timer, now), endAt: null } })
export const setMode = (d: Day, mode: Mode): Day => ({ ...d, timer: ready(d.settings, mode, d.timer.round, d.timer.task) })

/** Ends the session, records the focus time that really passed, and lines up what comes next. */
export function finish(d: Day, now: number): Day {
  const t = d.timer
  const minutes = Math.round(((t.total - leftOf(t, now)) / MINUTE) * 10) / 10
  if (t.mode !== 'focus') return { ...d, timer: ready(d.settings, 'focus', t.mode === 'long' ? 0 : t.round, t.task) }
  // Under a minute is a false start, not a session.
  if (t.startedAt === null || minutes < 1) return setMode(d, 'focus')
  const round = t.round + 1
  const known = d.log.some((s) => s.id === t.startedAt)
  const session = { id: t.startedAt, day: dayOf(t.startedAt), minutes, task: t.task, name: d.tasks.find((x) => x.id === t.task)?.text ?? '' }
  return { ...d, log: known ? d.log : [...d.log, session].slice(-LIMITS.log), timer: ready(d.settings, round >= d.settings.every ? 'long' : 'short', round, t.task) }
}

/** Closes a session whose time is up, also when that happened while the page was closed. */
export function settle(d: Day, now: number): Day {
  if (d.timer.endAt === null || now < d.timer.endAt) return d
  const next = finish(d, d.timer.endAt)
  return d.settings.auto ? start(next, now) : next
}

export function setSettings(d: Day, part: Partial<Settings>): Day {
  const settings = { ...d.settings, ...part }
  // A session that has begun keeps its length.
  return { ...d, settings, timer: d.timer.startedAt === null ? ready(settings, d.timer.mode, d.timer.round, d.timer.task) : d.timer }
}

const newId = (list: { id: string }[]) => { let n = list.length + 1; while (list.some((x) => x.id === `i${n}`)) n++; return `i${n}` }
export function addTask(d: Day, text: string): Day {
  const t = text.replace(/\s+/g, ' ').trim().slice(0, 200)
  if (!t || d.tasks.length >= LIMITS.tasks) return d
  const id = newId([...d.tasks, ...d.log.map((s) => ({ id: s.task }))])
  // The first task becomes the one to focus on, because that is why someone typed it.
  return { ...d, tasks: [...d.tasks, { id, text: t, done: '' }], timer: d.tasks.some((x) => x.id === d.timer.task && !x.done) ? d.timer : { ...d.timer, task: id } }
}
export function tick(d: Day, id: string, today: string): Day {
  const tasks = d.tasks.map((t) => (t.id === id ? { ...t, done: t.done ? '' : today } : t))
  const now = tasks.find((t) => t.id === id)
  // Move on to the next open task when the current one is finished.
  return { ...d, tasks, timer: now?.done && d.timer.task === id ? { ...d.timer, task: tasks.find((t) => !t.done)?.id ?? '' } : d.timer }
}
export const removeTask = (d: Day, id: string): Day => ({ ...d, tasks: d.tasks.filter((t) => t.id !== id), timer: d.timer.task === id ? { ...d.timer, task: '' } : d.timer })
export const choose = (d: Day, id: string): Day => ({ ...d, timer: { ...d.timer, task: d.timer.task === id ? '' : id } })
export function addHabit(d: Day, name: string): Day {
  const n = name.replace(/\s+/g, ' ').trim().slice(0, 60)
  return !n || d.habits.length >= LIMITS.habits ? d : { ...d, habits: [...d.habits, { id: newId(d.habits), name: n, days: [] }] }
}
export const mark = (d: Day, id: string, day: string): Day => ({ ...d, habits: d.habits.map((h) => (h.id === id ? { ...h, days: h.days.includes(day) ? h.days.filter((x) => x !== day) : [...h.days, day].sort().slice(-LIMITS.days) } : h)) })

/** Days in a row up to today. A day that has only just begun does not break the row. */
export function streak(days: Iterable<string>, today: string): number {
  const set = new Set(days)
  let day = set.has(today) ? today : addDays(today, -1)
  let n = 0
  while (set.has(day)) (n++, (day = addDays(day, -1)))
  return n
}

export function stats(d: Day, today: string, span = 14) {
  const days = lastDays(today, span).map((day) => ({ day, minutes: 0, sessions: 0 }))
  const at = new Map(days.map((x) => [x.day, x]))
  const names = new Map<string, number>()
  for (const s of d.log) {
    const x = at.get(s.day)
    if (!x) continue
    x.minutes += s.minutes
    x.sessions++
    names.set(s.name, (names.get(s.name) ?? 0) + s.minutes)
  }
  return {
    days, today: days.at(-1)!, week: days.slice(-7).reduce((n, x) => n + x.minutes, 0), streak: streak(d.log.map((s) => s.day), today),
    tasks: [...names].map(([name, minutes]) => ({ name, minutes })).sort((a, b) => b.minutes - a.minutes),
  }
}
export function duration(minutes: number): string {
  const m = Math.round(minutes)
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`
}

/** A made-up fortnight, so a first visit shows what the page looks like in use. */
export function sample(today: string): Day {
  const d = fresh()
  const names = ['Finish the talk outline', 'Review the login change', 'Plan the garden bed']
  const tasks = [...names.map((text, i) => ({ id: `i${i + 1}`, text, done: '' })), { id: 'i4', text: 'Reply to Ines', done: today }]
  const counts = [3, 4, 0, 1, 4, 5, 3, 2, 4, 0, 3, 5, 4, 2]
  const log = lastDays(today, 14).flatMap((day, i) => Array.from({ length: counts[i] }, (_, k): Session => ({ id: i * 100 + k + 1, day, minutes: 25, task: `i${((i + k) % 3) + 1}`, name: names[(i + k) % 3] })))
  const kept = (gaps: number[]) => lastDays(today, 14).filter((_, i) => !gaps.includes(13 - i))
  return { ...d, tasks, log, timer: { ...d.timer, task: 'i1', round: 2 }, habits: [{ id: 'i1', name: 'Walk before lunch', days: kept([4, 9]) }, { id: 'i2', name: 'Phone in another room', days: kept([0, 2, 5]) }, { id: 'i3', name: 'Read ten pages', days: kept([1, 3, 6]) }] }
}

const DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '')
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const list = (v: unknown, max: number): any[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object').slice(-max) : [])
const unique = <T extends { id: string | number }>(items: T[]) => [...new Map(items.map((x) => [x.id, x])).values()]

/** Reads what was stored or exported, and repairs or drops whatever does not fit. */
export function readDay(raw: unknown): Day | null {
  const r = raw as Record<string, any> | null
  if (!r || typeof r !== 'object' || !Array.isArray(r.tasks) || !Array.isArray(r.log)) return null
  const given = r.settings && typeof r.settings === 'object' ? r.settings : {}
  const settings = { ...SETTINGS }
  for (const k of Object.keys(RANGES) as (keyof typeof RANGES)[]) if (isNum(given[k])) settings[k] = Math.round(Math.min(RANGES[k][1], Math.max(RANGES[k][0], given[k])))
  for (const k of ['sound', 'notify', 'auto'] as const) if (typeof given[k] === 'boolean') settings[k] = given[k]
  const tasks = unique(list(r.tasks, LIMITS.tasks).filter((t) => str(t.id, 40) && str(t.text, 200).trim()).map((t): Task => ({ id: str(t.id, 40), text: str(t.text, 200), done: DAY.test(t.done) ? t.done : '' })))
  const habits = unique(list(r.habits, LIMITS.habits).filter((h) => str(h.id, 40) && str(h.name, 60).trim()).map((h): Habit => ({ id: str(h.id, 40), name: str(h.name, 60), days: [...new Set<string>((Array.isArray(h.days) ? h.days : []).filter((x: unknown) => typeof x === 'string' && DAY.test(x)))].sort().slice(-LIMITS.days) })))
  const log = unique(list(r.log, LIMITS.log).filter((s) => isNum(s.id) && DAY.test(s.day) && isNum(s.minutes) && s.minutes > 0 && s.minutes <= 180).map((s): Session => ({ id: s.id, day: s.day, minutes: s.minutes, task: str(s.task, 40), name: str(s.name, 200) })))
  const t = r.timer
  const task = tasks.some((x) => x.id === t?.task) ? t.task : ''
  const round = isNum(t?.round) ? Math.min(12, Math.max(0, Math.round(t.round))) : 0
  const mode: Mode = (['focus', 'short', 'long'] as const).find((m) => m === t?.mode) ?? 'focus'
  const sane = t && isNum(t.total) && t.total >= MINUTE && t.total <= 180 * MINUTE && isNum(t.left) && t.left >= 0 && t.left <= t.total && isNum(t.startedAt) && (t.endAt === null || (isNum(t.endAt) && t.endAt >= t.startedAt))
  return { settings, tasks, habits, log, timer: sane ? { mode, total: t.total, left: t.left, endAt: t.endAt, startedAt: t.startedAt, round, task } : ready(settings, mode, round, task) }
}
