import { renderToString } from 'react-dom/server'
import { createElement } from 'react'
import { describe, expect, it } from 'vitest'
import { samples } from './code'
import { Docs, GUIDES, SAME } from './guides'
import { human, isoWeek, read, readAs, toMs, UNITS } from './stamp'

const set = { zone: 'UTC', now: Date.UTC(2026, 11, 28) }
const at = (s: string, zone = 'UTC') => toMs(read(s, { ...set, zone })[0].ns) / 1000
const day = (s: string, id: string) => new Date(toMs(readAs(s, id, set).ns)).toISOString()

describe('what the guides say is true', () => {
  it('the table has every format, all at the same moment', () => {
    expect(Object.keys(SAME).sort()).toEqual(UNITS.map((u) => u.id).sort())
    for (const [id, v] of Object.entries(SAME)) expect(day(v, id), id).toBe('2026-01-01T00:00:00.000Z')
  })
  it('dates', () => {
    expect(at('2026-01-01 09:00', 'Asia/Kolkata')).toBe(1767238200)
    expect(at('2026-01-01 09:00', 'Europe/London')).toBe(1767258000)
    for (const s of ['1 January 2026 9am', 'January 1, 2026, 9:00 AM', '2026-01-01T03:30:00Z']) expect(at(s)).toBe(s.endsWith('Z') ? 1767238200 : 1767258000)
    expect(at('Thu, 01 Jan 2026 09:00:00 +0530')).toBe(1767238200)
    expect(at('20260101T033000Z')).toBe(1767238200)
    expect(isoWeek(read('2027-01-01', set)[0].ns).slice(0, 2)).toEqual([2026, 53])
    expect(human(788918400n * 1_000_000_000n, 'UTC').date).toBe('Sunday, 1 January 1995')
    expect(at('2001-09-09 01:46:40')).toBe(1e9)
    expect(human(9999999999n * 1_000_000_000n, 'UTC').date).toContain('2286')
  })
  it('sums', () => {
    expect((46023 - 25569) * 86400).toBe(1767225600)
    expect(46023 - 44561).toBe(1462)
    expect(134116992000000000n / 10_000_000n - 11_644_473_600n).toBe(1767225600n)
    expect((639028224000000000n - 621355968000000000n) / 10_000_000n).toBe(1767225600n)
    expect(day('46023.5', 'excel')).toBe('2026-01-01T12:00:00.000Z')
    expect(new Date(-(2 ** 31) * 1000).getUTCFullYear()).toBe(1901)
  })
  it('counts the code samples', () => expect(samples(0n).length).toBe(18))
  it('every page has a real guide', () => {
    for (const [k, g] of Object.entries({ ...GUIDES, main: createElement(Docs) })) expect(renderToString(g).replace(/<[^>]+>/g, ' ').split(/\s+/).length, k).toBeGreaterThan(150)
  })
})
