import { expect, it } from 'vitest'
import { nextRuns, parseCron, PRESETS } from './cron'
import { dateIn, dayShare, week } from './week'

const now = Date.UTC(2026, 11, 28, 20, 30) // A Monday.
it('knows which days run', () => {
  expect(week(parseCron('30 9 * * 1-5'), 'UTC', now).days.map((d) => d.runs)).toEqual([true, true, true, true, true, false, false])
  expect(week(parseCron('0 0 1 * *'), 'UTC', now).days.map((d) => d.runs)).toEqual([false, false, false, false, true, false, false])
  expect(week(parseCron('0 0 30 2 *'), 'UTC', now).days.some((d) => d.runs)).toBe(false)
})
it('starts from today in the chosen timezone', () => {
  expect(week(parseCron('0 0 * * *'), 'Asia/Tokyo', now).days[0].date).toBe('2026-12-29')
  expect(dayShare(now, 'Asia/Tokyo')).toBeCloseTo(5.5 / 24)
  expect(dateIn(now, 'America/Los_Angeles')).toBe('2026-12-28')
})
it('agrees with the real run times', () => {
  for (const [, text] of [...PRESETS, ['', '15 6,18 */3 * 2'] as const]) {
    const w = week(parseCron(text), 'Europe/Berlin', now)
    const end = Date.parse(`${w.days[6].date}T22:00:00Z`)
    // Which minutes it runs at does not change the days, so once an hour is enough.
    const real = new Set(nextRuns(text.replace(/^\S+/, '0'), 'Europe/Berlin', now, 200).filter((t) => t < end).map((t) => dateIn(t, 'Europe/Berlin')))
    // Today may already be over for a schedule, so compare from tomorrow.
    expect(w.days.slice(1).filter((d) => d.runs).map((d) => d.date), text).toEqual(w.days.slice(1).map((d) => d.date).filter((d) => real.has(d)))
  }
})
