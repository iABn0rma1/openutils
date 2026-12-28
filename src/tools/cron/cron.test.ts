import { describe as group, expect, it } from 'vitest'
import { advice, describe, nextRuns, parseCron, PRESETS } from './cron'

const at = (s: string) => Date.parse(s)
const runs = (text: string, tz: string, from: string, n: number) => nextRuns(parseCron(text).text, tz, at(from), n).map((t) => new Date(t).toISOString().slice(0, 16))

group('parseCron', () => {
  it('reads every kind of field', () => {
    const { fields } = parseCron('*/15 9-17 1,15 jan,JUL mon-fri')
    expect(fields.map((f) => f.shape.mode)).toEqual(['step', 'range', 'list', 'list', 'range'])
    expect(fields[0].values).toEqual([0, 15, 30, 45])
    expect(fields[3].values).toEqual([1, 7])
    expect(fields[4].values).toEqual([1, 2, 3, 4, 5])
  })
  it('treats 7 as Sunday and expands shortcuts', () => {
    expect(parseCron('0 0 * * 7').fields[4].values).toEqual([0])
    expect(parseCron('0 0 * * 5-7').fields[4].values).toEqual([0, 5, 6])
    expect(parseCron('@daily').text).toBe('0 0 * * *')
  })
  it.each([
    ['60 * * * *', 'Minute: 60'], ['* 24 * * *', 'Hour'], ['* * 0 * *', 'Day of month'], ['* * * 13 *', 'Month'], ['* * * * 8', 'Weekday'],
    ['* * * *', 'This has 4'], ['0 0 * * * *', 'seconds'], ['*/0 * * * *', 'above 0'], ['5,,6 * * * *', 'empty'], ['* 22-2 * * *', 'backwards'],
    ['0 0 L * *', 'Quartz'], ['0 0 ? * *', 'Quartz'], ['a * * * *', 'not a valid'], ['1- * * * *', 'range'], ['@reboot', 'starts'], ['', 'Type'],
  ])('explains what is wrong with %s', (s, msg) => expect(() => parseCron(s)).toThrow(msg))
})

group('nextRuns', () => {
  it('respects the timezone', () => {
    expect(runs('30 9 * * 1-5', 'Asia/Kolkata', '2026-01-02T05:00Z', 2)).toEqual(['2026-01-05T04:00', '2026-01-06T04:00'])
  })
  it('follows daylight saving changes', () => {
    expect(runs('0 9 * * *', 'America/New_York', '2026-03-07T00:00Z', 3)).toEqual(['2026-03-07T14:00', '2026-03-08T13:00', '2026-03-09T13:00'])
  })
  it('runs when either day field matches', () => {
    expect(runs('0 0 13 * 5', 'UTC', '2026-01-01T00:00Z', 4)).toEqual(['2026-01-02T00:00', '2026-01-09T00:00', '2026-01-13T00:00', '2026-01-16T00:00'])
  })
  it('finds leap days and gives up on impossible dates', () => {
    expect(runs('0 0 29 2 *', 'UTC', '2026-01-01T00:00Z', 1)).toEqual(['2028-02-29T00:00'])
    expect(runs('0 0 30 2 *', 'UTC', '2026-01-01T00:00Z', 1)).toEqual([])
  })
  it('agrees with the parsed fields over many runs', () => {
    for (const s of ['*/7 */5 * * *', '3-59/10 1,13 */4 2-11/3 *', '15 6 * * sun,3', '0 0 * * 5-7']) {
      const { fields: f } = parseCron(s)
      for (const t of nextRuns(s, 'UTC', at('2026-01-01T00:00Z'), 60)) {
        const d = new Date(t)
        expect([f[0].values.includes(d.getUTCMinutes()), f[1].values.includes(d.getUTCHours()), f[2].values.includes(d.getUTCDate()), f[3].values.includes(d.getUTCMonth() + 1), f[4].values.includes(d.getUTCDay())], `${s} at ${d.toISOString()}`).toEqual([true, true, true, true, true])
      }
    }
  })
})

group('advice', () => {
  const a = (s: string) => advice(parseCron(s)).join(' ')
  it('warns about surprises', () => {
    expect(a('*/7 * * * *')).toContain('only 4 minutes later')
    expect(a('*/90 * * * *')).toContain('only ever means minute 0')
    expect(a('0 0 13 * 5')).toContain('either')
    expect(a('0 0 31 * *')).toContain('February, April, June, September and November are skipped')
    expect(a('* 9 * * *')).toContain('every minute')
  })
  it('stays quiet for presets', () => {
    for (const [, s] of PRESETS) {
      expect(a(s), s).toBe('')
      expect(describe(s)).not.toBe('')
    }
  })
})
