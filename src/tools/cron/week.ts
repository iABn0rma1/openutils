import { nextRuns, type Cron } from './cron'

const DAY = 86_400_000
export interface Day { date: string; label: string; runs: boolean }
export interface Week { days: Day[]; hours: number[]; minutes: number[]; perDay: number }

/** The date in a timezone, as 2026-12-28. */
export const dateIn = (t: number, zone: string) => new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(t)
/** How much of the day has passed on the clock there, from 0 to 1. */
export function dayShare(t: number, zone: string) {
  const [h, m] = new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(t).split(':').map(Number)
  return (h * 60 + m) / 1440
}

/** The next seven days, and which of them have runs. */
export function week({ fields }: Cron, zone: string, now: number): Week {
  // Asking for noon on each matching day leaves the awkward day and weekday rules to the cron library.
  const noons = new Set(nextRuns(`0 12 ${fields.slice(2).map((f) => f.text).join(' ')}`, zone, now - 2 * DAY, 10).map((t) => dateIn(t, zone)))
  const today = Date.parse(`${dateIn(now, zone)}T12:00:00Z`)
  const days = Array.from({ length: 7 }, (_, i) => {
    const t = today + i * DAY
    const date = new Date(t).toISOString().slice(0, 10)
    return { date, runs: noons.has(date), label: i === 0 ? 'Today' : new Date(t).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', timeZone: 'UTC' }) }
  })
  const [minutes, hours] = [fields[0].values, fields[1].values]
  return { days, hours, minutes, perDay: hours.length * minutes.length }
}
