import { CronExpressionParser } from 'cron-parser'
import cronstrue from 'cronstrue'

export interface FieldSpec {
  name: string
  /** Used in sentences: "every 5 minutes". */
  unit: string
  min: number
  max: number
  names?: string[]
}

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export const FIELDS: FieldSpec[] = [
  { name: 'Minute', unit: 'minute', min: 0, max: 59 },
  { name: 'Hour', unit: 'hour', min: 0, max: 23 },
  { name: 'Day of month', unit: 'day', min: 1, max: 31 },
  { name: 'Month', unit: 'month', min: 1, max: 12, names: MONTHS },
  { name: 'Weekday', unit: 'weekday', min: 0, max: 6, names: DAYS },
]

const ALIASES: Record<string, string> = {
  '@yearly': '0 0 1 1 *', '@annually': '0 0 1 1 *', '@monthly': '0 0 1 * *', '@weekly': '0 0 * * 0', '@daily': '0 0 * * *', '@midnight': '0 0 * * *', '@hourly': '0 * * * *',
}

export class CronError extends Error {}

export type Shape =
  | { mode: 'every' }
  | { mode: 'step'; step: number }
  | { mode: 'list'; values: number[] }
  | { mode: 'range'; from: number; to: number }
  | { mode: 'custom' }

export interface Field {
  text: string
  values: number[]
  shape: Shape
}

function parseField(text: string, f: FieldSpec): Field {
  const bad = (msg: string): never => {
    throw new CronError(`${f.name}: ${msg}`)
  }
  const weekday = f.unit === 'weekday'
  const top = weekday ? 7 : f.max
  const value = (s: string): number => {
    const named = f.names?.findIndex((n) => n.slice(0, 3).toLowerCase() === s.toLowerCase()) ?? -1
    if (named >= 0) return named + f.min
    if (!/^\d+$/.test(s)) {
      if (/[LW#?]/i.test(s)) bad(`${s} uses L, W, # or ?, which only some schedulers such as Quartz and AWS support. This tool covers standard cron.`)
      bad(`"${s}" is not a valid value.`)
    }
    const n = Number(s)
    if (n < f.min || n > top) bad(`${n} is out of range. Use ${f.min} to ${top}.`)
    return n
  }
  const values = new Set<number>()
  for (const part of text.split(',')) {
    if (!part) bad('there is an empty entry next to a comma.')
    const [range, step, extra] = part.split('/')
    if (extra !== undefined) bad(`"${part}" has more than one /.`)
    const by = step === undefined ? 1 : /^[1-9]\d*$/.test(step) ? Number(step) : bad(`"/${step}" must be a whole number above 0.`)
    let from = f.min
    let to = f.max
    if (range !== '*') {
      const ends = range.split('-')
      if (ends.length > 2 || ends.includes('')) bad(`"${range}" is not a valid range.`)
      from = value(ends[0])
      to = ends[1] !== undefined ? value(ends[1]) : step === undefined ? from : f.max
      if (from > to) bad(`the range ${range} runs backwards. Split it in two, for example ${from}-${f.max},${f.min}-${to}.`)
    }
    for (let n = from; n <= to; n += by) values.add(weekday && n === 7 ? 0 : n)
  }
  const sorted = [...values].sort((a, b) => a - b)

  const step = /^\*\/(\d+)$/.exec(text)
  const range = /^([^,/-]+)-([^,/-]+)$/.exec(text)
  let shape: Shape = { mode: 'custom' }
  if (text === '*') shape = { mode: 'every' }
  else if (step) shape = { mode: 'step', step: Number(step[1]) }
  else if (range && value(range[2]) <= f.max) shape = { mode: 'range', from: value(range[1]), to: value(range[2]) }
  else if (!/[*/-]/.test(text)) shape = { mode: 'list', values: sorted }
  return { text, values: sorted, shape }
}

export interface Cron {
  /** The five fields, with any @alias expanded. */
  text: string
  fields: Field[]
}

export function parseCron(input: string): Cron {
  let text = input.trim().replace(/\s+/g, ' ')
  if (!text) throw new CronError('Type a cron expression, or choose a preset.')
  if (text.startsWith('@')) {
    const found = ALIASES[text.toLowerCase()]
    if (!found)
      throw new CronError(text.toLowerCase() === '@reboot' ? '@reboot runs once when the machine starts, so it has no schedule to show.' : `${text} is not a known shortcut.`)
    text = found
  }
  const parts = text.split(' ')
  if (parts.length !== 5)
    throw new CronError(
      `Standard cron has 5 fields: minute, hour, day, month and weekday. This has ${parts.length}.${parts.length === 6 ? ' Some schedulers add a seconds or year field, which this tool does not cover.' : ''}`,
    )
  return { text, fields: parts.map((p, i) => parseField(p, FIELDS[i])) }
}

export const describe = (text: string, use24 = false) => cronstrue.toString(text, { use24HourTimeFormat: use24, verbose: false })

/** Next run times in milliseconds. Empty when the schedule can never run. */
export function nextRuns(text: string, tz: string, from: number, count: number): number[] {
  const out: number[] = []
  try {
    const it = CronExpressionParser.parse(text, { currentDate: new Date(from), tz })
    while (out.length < count) out.push(it.next().getTime())
  } catch {
    // The library throws when it finds no further dates, such as 30 February.
  }
  return out
}

const list = (xs: (string | number)[]) => (xs.length < 2 ? `${xs[0] ?? ''}` : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`)

/** Things about a valid schedule that tend to surprise people. */
export function advice({ fields }: Cron): string[] {
  const out: string[] = []
  const [minute, hour, dom, month, dow] = fields
  for (const [f, spec, size] of [[minute, FIELDS[0], 60], [hour, FIELDS[1], 24]] as const) {
    if (f.shape.mode !== 'step') continue
    const { step } = f.shape
    if (step >= size) out.push(`${f.text} only ever means ${spec.unit} 0, because the count restarts at each ${size === 60 ? 'hour' : 'day'}.`)
    else if (size % step)
      out.push(`${f.text} is not evenly spaced. It runs at ${spec.unit}s ${list(f.values.length > 6 ? [...f.values.slice(0, 3), '…', f.values.at(-1)!] : f.values)}, then starts again at 0, only ${size - f.values.at(-1)!} ${spec.unit}s later.`)
  }
  if (dom.text !== '*' && dow.text !== '*')
    out.push('Both a day of the month and a weekday are set. Cron runs when either one matches, not only when both do.')
  if (dom.shape.mode === 'step') out.push('Counting days starts again on the 1st, so the gap is uneven at the end of a month.')
  const lengths = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
  if (dow.text === '*') {
    const first = dom.values[0]
    const skipped = month.values.filter((m) => lengths[m - 1] < first)
    if (skipped.length && skipped.length < month.values.length)
      out.push(`${list(skipped.map((m) => MONTHS[m - 1]))} ${skipped.length === 1 ? 'is' : 'are'} skipped, because ${skipped.length === 1 ? 'it has' : 'they have'} no day ${first}.`)
  }
  if (minute.text === '*' && hour.text !== '*') out.push('The minute is *, so this runs every minute during those hours. For once an hour, set the minute to 0.')
  return out
}

export const PRESETS: [string, string][] = [
  ['Every 5 minutes', '*/5 * * * *'],
  ['Every hour', '0 * * * *'],
  ['Every day at midnight', '0 0 * * *'],
  ['Weekdays at 09:00', '0 9 * * 1-5'],
  ['Every Monday at 08:00', '0 8 * * 1'],
  ['Working hours, every 30 minutes', '*/30 9-17 * * 1-5'],
  ['First of the month', '0 0 1 * *'],
  ['Every quarter', '0 0 1 1,4,7,10 *'],
]
