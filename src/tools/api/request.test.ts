import { execFileSync } from 'node:child_process'
import { describe, expect, it } from 'vitest'
import { blockedHeaders, blocker, buildHeaders, buildUrl, forHistory, readHistory, toCurl, type Draft } from './request'

const p = (name: string, value: string, on = true) => ({ name, value, on })
const draft = (d: Partial<Draft>): Draft => ({ method: 'GET', url: 'https://api.test/x', params: [], headers: [], body: '', ...d })

describe('buildUrl', () => {
  const u = (url: string, params = [] as Draft['params']) => buildUrl({ url, params }).href
  it('adds a scheme and parameters', () => {
    expect(u('api.test/x')).toBe('https://api.test/x')
    expect(u('localhost:8000/x')).toBe('http://localhost:8000/x')
    expect(u('https://api.test/x?a=1%2C2#top', [p('q', 'a b&c'), p('off', '1', false), p('', 'x')])).toBe('https://api.test/x?a=1%2C2&q=a%20b%26c#top')
  })
  it.each([['', 'Enter'], ['https://', 'valid'], ['ftp://x.test', 'http'], ['https://a:b@x.test', 'Authorization']])('rejects %s', (s, m) => expect(() => u(s)).toThrow(m))
})

describe('headers', () => {
  it('sets a content type only when there is a body and none was given', () => {
    expect(buildHeaders(draft({ method: 'POST', body: '{"a":1}' }))).toEqual([['Content-Type', 'application/json']])
    expect(buildHeaders(draft({ method: 'POST', body: 'hi' }))).toEqual([['Content-Type', 'text/plain']])
    expect(buildHeaders(draft({ method: 'POST', body: 'a=1', headers: [p('content-type', 'x/y')] }))).toEqual([['content-type', 'x/y']])
    expect(buildHeaders(draft({ body: '{"a":1}' }))).toEqual([])
  })
  it('rejects names and values that cannot be sent', () => {
    expect(() => buildHeaders(draft({ headers: [p('a b', '1')] }))).toThrow('header name')
    expect(() => buildHeaders(draft({ headers: [p('a', 'x\ny')] }))).toThrow('cannot carry')
  })
  it('spots headers the browser will drop', () => expect(blockedHeaders(draft({ headers: [p('Cookie', 'a'), p('Accept', 'b'), p('Host', 'c', false)] }))).toEqual(['Cookie']))
})

it('predicts mixed content blocks', () => {
  expect(blocker(new URL('http://api.test'), { protocol: 'https:' })).toContain('https')
  expect(blocker(new URL('http://localhost:3000'), { protocol: 'https:' })).toBeNull()
  expect(blocker(new URL('http://api.test'), { protocol: 'http:' })).toBeNull()
})

describe('toCurl', () => {
  it('survives a real shell unchanged', () => {
    const body = `{"msg":"it's $HOME \`id\` \\\\ \\"ok\\""}\n`
    const cmd = toCurl(draft({ method: 'POST', params: [p('q', "a'b")], headers: [p('X-A', "it's")], body }))
    // Sent on stdin, because Windows rewrites backslashes in arguments.
    const out = execFileSync('bash', { input: `curl() { printf '%s\\0' "$@"; }; ${cmd}`, encoding: 'utf8' })
    expect(out.split('\0').slice(0, -1)).toEqual(['-X', 'POST', "https://api.test/x?q=a%27b", '-H', "X-A: it's", '-H', 'Content-Type: application/json', '--data-raw', body])
  })
})

describe('history', () => {
  it('leaves out likely secrets', () => {
    const h = forHistory(draft({
      method: 'POST', url: 'https://api.test/x?api_key=abc&page=2', params: [p('access_token', 's'), p('monkey', 'ok')], headers: [p('Authorization', 'Bearer s'), p('X-API-Key', 's'), p('Accept', 'a')], body: '{"password":"s"}',
    }))
    expect(h).toMatchObject({ url: 'https://api.test/x?api_key=&page=2', body: '' })
    expect([...h.params, ...h.headers].map((x) => x.value)).toEqual(['', 'ok', '', '', 'a'])
    expect(JSON.stringify(h)).not.toContain('"s"')
  })
  it('ignores damaged storage', () => {
    expect(readHistory('nope')).toEqual([])
    expect(readHistory('[{"id":1},null]')).toEqual([])
    const ok = [{ id: 1, status: 200, draft: draft({}) }]
    expect(readHistory(JSON.stringify(ok))).toEqual(ok)
  })
})
