import { DatabaseSync } from 'node:sqlite'
import { expect, it } from 'vitest'
import { csv, samples } from './code'

const NS = 1767323045n * 1_000_000_000n // 2026-01-02 03:04:05
const get = (id: string) => samples(NS).find((s) => s.id === id)!

it('the JavaScript works', () => {
  const s = get('javascript')
  expect(eval(s.toDate)).toBe('2026-01-02T03:04:05.000Z')
  expect(eval(s.toUnix)).toBe(1767323045)
  expect(eval(s.now)).toBeCloseTo(Date.now() / 1000, -1)
})
it('the SQLite works', () => {
  const db = new DatabaseSync(':memory:')
  const one = (q: string) => Object.values(db.prepare(q).get()!)[0]
  expect(one(get('sqlite').toDate)).toBe('2026-01-02 03:04:05')
  expect(one(get('sqlite').toUnix)).toBe(1767323045)
  expect(Number(one(get('sqlite').now))).toBeCloseTo(Date.now() / 1000, -1)
})
it('SQL Server gets numbers that fit in 32 bits', () => {
  for (const n of [-5n, 0n, 4_102_444_800n]) {
    const [, rest, days] = /SECOND, (-?\d+), DATEADD\(DAY, (-?\d+)/.exec(samples(n * 1_000_000_000n).find((s) => s.id === 'sqlserver')!.toDate)!
    expect(BigInt(days) * 86400n + BigInt(rest)).toBe(n)
  }
})
it('quotes CSV', () => expect(csv([['a', 'Thursday, 1'], ['"', '2']])).toBe('a,"Thursday, 1"\r\n"""",2'))
