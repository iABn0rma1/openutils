import { describe, expect, it } from 'vitest'
import { relative } from '../../lib/time'
import { discord, human, read, readAs, StampError, toMs, UNITS, write } from './stamp'

const set = { zone: 'UTC', now: Date.UTC(2026, 11, 28, 12) }
const iso = (s: string, zone = 'UTC') => {
  const r = read(s, { ...set, zone })[0]
  return `${r.id} ${new Date(toMs(r.ns)).toISOString()}`
}
const NEW_YEAR = '2026-01-01T00:00:00.000Z'

describe('reading numbers', () => {
  it.each([
    ['1767225600', 's'], ['1767225600000', 'ms'], ['1767225600000000', 'us'], ['1767225600000000000', 'ns'], ['134116992000000000', 'filetime'], ['639028224000000000', 'ticks'],
    ['13411699200000000', 'webkit'], ['46023', 'excel'], ['61041', 'mjd'], ['2461041.5', 'jd'], ['20454', 'days'], ['20260101', 'compact'], ['20260101000000', 'compact'], ['0x6955b900', 's'],
    ['1_767_225_600', 's'], ['1,767,225,600', 's'], ['1767225600.0', 's'], ['1767225600000L', 'ms'],
  ])('%s is %s', (s, id) => expect(iso(s)).toBe(`${id} ${NEW_YEAR}`))
  it.each([
    ['788918400', 'cocoa'], ['1451260818', 'gps'], ['2082844800', 'sasdt'], ['3850070400', 'hfs'], ['3976214400', 'ntp'], ['820540800000000', 'pg'], ['44561', 'excel1904'], ['788918400000000000', 'cocoans'], ['24107', 'sasd'],
  ])('%s can also be %s', (s, id) => {
    expect(new Date(toMs(read(s, set).find((r) => r.id === id)!.ns)).toISOString()).toBe(NEW_YEAR)
    expect(new Date(toMs(readAs(s, id, set).ns)).toISOString()).toBe(NEW_YEAR)
  })
  it('knows moments before 1970, zero and small numbers', () => {
    expect(iso('0')).toBe('s 1970-01-01T00:00:00.000Z')
    expect(iso('-1')).toBe('s 1969-12-31T23:59:59.000Z')
    expect(iso('-2208988800')).toBe('s 1900-01-01T00:00:00.000Z')
    expect(iso('2147483647')).toBe('s 2038-01-19T03:14:07.000Z')
  })
  it('keeps every digit', () => {
    const r = read('1767225600123456789', set)[0]
    expect(r.ns).toBe(1767225600123456789n)
    expect(human(r.ns, 'UTC').time).toBe('00:00:00.123456789')
    expect(read('1767225600.123456', set)[0].ns).toBe(1767225600123456000n)
  })
  it('agrees with itself: every format written is read back as the same moment', () => {
    const ns = 1767225600n * 1_000_000_000n
    for (const g of write(ns, 'UTC')) for (const r of g.rows) {
      if (r.id === 'week' || r.id === 'ordinal' || r.id === 'hex') { expect(read(r.value, set)[0].ns, r.id).toBe(ns); continue }
      if (UNITS.some((u) => u.id === r.id) || r.id === 'discord') expect(readAs(r.value, r.id, set).ns, r.id).toBe(ns)
      else expect(read(r.value, set)[0].ns, `${r.id} ${r.value}`).toBe(ns)
    }
  })
})

describe('reading dates', () => {
  const T = '2026-03-05T14:07:09.000Z'
  it.each([
    '2026-03-05T14:07:09Z', '2026-03-05T19:37:09+05:30', '2026-03-05T19:37:09+0530', '20260305T140709Z', '2026-03-05 14:07:09', '2026-03-05 14:07:09+00', '2026-03-05 14:07:09.000000', '2026/03/05 14:07:09',
    '2026-03-05T09:07:09-05:00[America/New_York]', '2026-03-05 14:07:09 UTC', '2026-03-05 02:07:09 PM', 'Thu, 05 Mar 2026 14:07:09 GMT', 'Thu, 5 Mar 2026 09:07:09 -0500', 'Thu Mar 05 2026 19:37:09 GMT+0530 (India Standard Time)',
    'Thu Mar  5 14:07:09 2026', 'Thu Mar  5 14:07:09 UTC 2026', 'Thursday, 05-Mar-26 14:07:09 GMT', '05-MAR-26 02.07.09.000000 PM', '05/Mar/2026:19:37:09 +0530', 'March 5, 2026 2:07:09 PM', '5 March 2026 at 14:07:09', 'Mar 5th, 2026, 14:07:09',
    "TIMESTAMP '2026-03-05 14:07:09'", "'2026-03-05 14:07:09'::timestamptz", "{ts '2026-03-05 14:07:09'}", '/Date(1772719629000)/', '"\\/Date(1772719629000)\\/"', 'new Date(1772719629000)', '<t:1772719629:R>', 'to_timestamp(1772719629)', "FROM_UNIXTIME(1772719629, '%Y')", "SELECT UNIX_TIMESTAMP('2026-03-05 14:07:09');", 'ISODate("2026-03-05T14:07:09Z")', '13/3/2026'.replace('13/3', '2026-03-05T14:07:09Z').slice(0, 20),
  ])('%s', (s) => expect(iso(s).split(' ')[1]).toBe(T))
  it.each([
    ['2026-01-01', NEW_YEAR], ['2026-W01-4', NEW_YEAR], ['2026-001', NEW_YEAR], ['1 Jan 2026', NEW_YEAR], ['January 1, 2026', NEW_YEAR], ['Jan 2026', NEW_YEAR], ['Jan  1 2026 12:00AM', NEW_YEAR], ['2025-12-31T24:00:00Z', NEW_YEAR],
    ['0001-01-01', '0001-01-01T00:00:00.000Z'], ['9999-12-31 23:59:59.999', '9999-12-31T23:59:59.999Z'], ['2024-02-29', '2024-02-29T00:00:00.000Z'], ['1 January 2026 5pm', '2026-01-01T17:00:00.000Z'], ['12 AM 1 Jan 2026', NEW_YEAR],
    ['yesterday', '2026-12-27T00:00:00.000Z'], ['in 2 hours', '2026-12-28T14:00:00.000Z'], ['3 days ago', '2026-12-25T12:00:00.000Z'], ['now - 30 min', '2026-12-28T11:30:00.000Z'],
  ])('%s', (s, want) => expect(iso(s).split(' ').at(-1)).toBe(want))
  it('says when a date can be read two ways, and offers both', () => {
    const r = read('01/02/2026', set)
    expect(r.map((x) => [x.id, new Date(toMs(x.ns)).toISOString().slice(0, 10)])).toEqual([['mdy', '2026-01-02'], ['dmy', '2026-02-01']])
    expect(r[0].note).toContain('two ways')
    expect(read('25/12/2026', set)).toHaveLength(1)
    expect(read('25.12.2026', set)[0].id).toBe('dmy')
  })
  it('uses the chosen time zone only when the text has none', () => {
    expect(iso('2026-01-01 05:30', 'Asia/Kolkata')).toBe(`sql ${NEW_YEAR}`)
    expect(read('2026-01-01 05:30', { ...set, zone: 'Asia/Kolkata' })[0].assumed).toBe(true)
    expect(iso('2026-01-01T00:00Z', 'Asia/Kolkata')).toBe(`iso ${NEW_YEAR}`)
    expect(read('2026-01-01T00:00Z', { ...set, zone: 'Asia/Kolkata' })[0].assumed).toBeUndefined()
  })
  it('warns when clocks change', () => {
    const ny = { ...set, zone: 'America/New_York' }
    expect(read('2026-03-08 02:30', ny)[0].note).toContain('never happened')
    expect(read('2026-11-01 01:30', ny)[0].note).toContain('twice')
    expect(iso('2026-11-01 01:30', 'America/New_York')).toContain('05:30:00')
    expect(read('2026-07-01 12:00', ny)[0].note).toBeUndefined()
  })
})

describe('ids', () => {
  it.each([
    ['507f1f77bcf86cd799439011', 'objectid', '2012-10-17T21:13:27.000Z'], ['017f22e2-79b0-7cc3-98c4-dc0c0c07398f', 'uuid', '2022-02-22T19:22:22.000Z'], ['c232ab00-9414-11ec-b3c8-9f6bdeced846', 'uuid', '2022-02-22T19:22:22.000Z'],
    ['1ec9414c-232a-6b00-b3c8-9f6bdeced846', 'uuid', '2022-02-22T19:22:22.000Z'], ['01ARZ3NDEKTSV4RRFFQ69G5FAV', 'ulid', '2016-07-30T23:54:10.259Z'],
  ])('%s', (s, id, want) => expect(iso(s)).toBe(`${id} ${want}`))
  it('offers snowflakes, and refuses random UUIDs', () => {
    expect(new Date(toMs(read('175928847299117063', set).find((r) => r.id === 'discord')!.ns)).toISOString()).toBe('2016-04-30T11:18:25.796Z')
    expect(new Date(toMs(readAs('1541815603606036480', 'twitter', set).ns)).toISOString()).toBe('2022-06-28T16:07:40.105Z')
    expect(() => read('9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d', set)).toThrow('random')
  })
})

it.each<[string, string]>([
  ['', 'Type a'], ['hello', 'not a format'], ['2026-02-30', 'has no day 30'], ['2026-13-01', 'no month 13'], ['2026-01-01 25:00', 'no hour 25'], ['12:30', 'without a date'], ['2026-W54', 'no week 54'], ['2026-366', 'no day 366'], ['13:00 PM 1 Jan 2026', 'no 13 PM'], ['9'.repeat(40), 'too large'],
])('explains what is wrong with %s', (s, why) => {
  expect(() => read(s, set)).toThrow(StampError)
  expect(() => read(s, set)).toThrow(why)
})

it('writes offsets, weeks and Discord tags', () => {
  const rows = Object.fromEntries(write(read('2026-07-01T12:00:00.5Z', set)[0].ns, 'Asia/Kolkata').flatMap((g) => g.rows).map((r) => [r.id, r.value]))
  expect(rows).toMatchObject({
    s: '1782907200', ms: '1782907200500', isoz: '2026-07-01T17:30:00.500+05:30', rfc2822: 'Wed, 01 Jul 2026 17:30:00 +0530', http: 'Wed, 01 Jul 2026 12:00:00 GMT', week: '2026-W27-3', ordinal: '2026-182',
    sqlz: '2026-07-01 17:30:00.500', timestamptz: '2026-07-01 17:30:00.500+05:30', datetimeoffset: '2026-07-01 17:30:00.5000000 +05:30', oracle: '01-JUL-26 05.30.00.500000 PM', compact: '20260701173000',
  })
  expect(discord(1767225600_000000000n, 'UTC', Date.UTC(2026, 0, 2), relative).map((r) => [r.value, r.note])).toEqual([
    ['<t:1767225600:R>', 'yesterday'], ['<t:1767225600:t>', '00:00'], ['<t:1767225600:T>', '00:00:00'], ['<t:1767225600:d>', '01/01/2026'], ['<t:1767225600:D>', '1 January 2026'], ['<t:1767225600:f>', '1 January 2026 00:00'], ['<t:1767225600:F>', 'Thursday, 1 January 2026 00:00'],
  ])
})
