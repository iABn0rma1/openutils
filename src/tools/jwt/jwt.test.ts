import { describe, expect, it } from 'vitest'
import { clean, decode, findings, sampleToken, status } from './decode'

const enc = (v: unknown) => Buffer.from(typeof v === 'string' ? v : JSON.stringify(v)).toString('base64url')
const make = (h: unknown, p: unknown, s = 'c2ln') => `${enc(h)}.${enc(p)}.${s}`
const now = Date.UTC(2026, 0, 1)
const sec = now / 1000

describe('decode', () => {
  it('reads a token, including non-English text', () => {
    const d = decode(make({ alg: 'HS256' }, { name: 'Zoë 🎈' }))
    expect(d.payload.name).toBe('Zoë 🎈')
    expect(d.signatureBytes).toBe(3)
    expect(decode(sampleToken(now)).payload.sub).toBe('user_4821')
  })
  it('accepts common copy and paste shapes', () => {
    const t = make({ alg: 'HS256' }, {})
    for (const s of [` ${t}\n`, `Bearer ${t}`, `Authorization: Bearer ${t}`, `"${t}"`, `${t.slice(0, 9)}\n${t.slice(9)}`]) expect(clean(s)).toBe(t)
  })
  it.each([
    ['abc', '3 parts'], ['a.b', 'signature may be missing'], ['a.b.c.d.e', 'JWE'], ['..', 'empty'],
    ['ab+d.e30.x', 'base64url'], ['abcde.e30.x', 'cut short'], [`${enc('hi')}.e30.x`, 'not valid JSON'], [`${enc([1])}.e30.x`, 'JSON object'],
  ])('explains what is wrong with %s', (t, msg) => expect(() => decode(t)).toThrow(msg))
})

describe('status', () => {
  it.each([
    [{ exp: sec }, 'expired'], [{ exp: sec + 1 }, 'current'], [{ nbf: sec + 1, exp: sec + 2 }, 'early'], [{}, 'no-expiry'], [{ exp: 'soon' }, 'unreadable'],
  ])('%o is %s', (p, s) => expect(status(p, now)).toBe(s))
})

describe('findings', () => {
  const f = (h: object, p: object, s?: string) => findings(decode(make(h, p, s)), now).join(' ')
  it('flags unsafe or mistaken tokens', () => {
    expect(f({ alg: 'none' }, {}, '')).toContain('unsigned')
    expect(f({ alg: 'HS256' }, {}, '')).toContain('signature is empty')
    expect(f({ alg: 'HS256' }, { exp: now })).toContain('milliseconds')
    expect(f({ alg: 'HS256' }, { exp: 1, iat: 2 })).toContain('before it was issued')
    expect(f({ alg: 'HS256' }, { iat: sec + 900 })).toContain('future')
  })
  it('stays quiet for a normal token', () => expect(findings(decode(sampleToken(now)), now)).toEqual([]))
})
