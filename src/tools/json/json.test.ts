import { describe, expect, it } from 'vitest'
import { toCsv, toTable } from './csv'
import { diff } from './diff'
import { format, JsonError, minify, parse, step } from './parse'

const root = (s: string) => parse(s).root
const error = (s: string): JsonError => {
  try {
    parse(s)
  } catch (e) {
    return e as JsonError
  }
  throw new Error(`parsed: ${s}`)
}

describe('parse', () => {
  it('agrees with JSON.parse on what is valid', () => {
    const cases = [
      '{}', '[]', 'null', ' true ', '-0', '1e5', '1E-2', '-1.5', '"a\\u00e9\\n"', '[1,[2,{"a":[]}]]', '{"":1}',
      '', ' ', '01', '1.', '.5', '+1', '-', '1e', '[1,]', '[,1]', '{"a":1,}', '{a:1}', "{'a':1}", '"\t"', '"\\x"', '"\\u12g4"',
      '[1 2]', '{"a" 1}', '{"a":}', 'tru', 'truee', 'nul', '1 2', '[1}', '{"a":1]', '"abc', '[', '{', '"a\nb"', '/*x*/1', '\u00a01', '0x10', '1a', '[1.2.3]', '-01',
    ]
    for (const c of cases) {
      let native = true
      try { JSON.parse(c) } catch { native = false }
      let ours = true
      try { parse(c) } catch (e) { expect(e, c).toBeInstanceOf(JsonError); ours = false }
      expect(ours, c).toBe(native)
      if (native) expect(JSON.parse(minify(root(c)))).toEqual(JSON.parse(c))
    }
  })
  it('points at the problem', () => {
    expect(error('{\n  "a": 1,\n}').at).toMatchObject({ line: 2, column: 9 })
    expect(error('{"id":7,"tags":["a","b"],}').at).toMatchObject({ line: 1, column: 25 })
    expect(error('{"a": None}').message).toContain('null')
    expect(error('[1, 2').message).toContain('never closed')
  })
  it('stops at extreme nesting without crashing', () => {
    expect(error('['.repeat(100_000)).message).toContain('nested')
    expect(() => parse('['.repeat(900) + ']'.repeat(900))).not.toThrow()
  })
  it('warns about duplicate keys and imprecise integers', () => {
    expect(parse('{"a":1,"a":2}').warnings).toHaveLength(1)
    expect(parse('[12345678901234567890]').warnings[0].message).toContain('precision')
    expect(parse('[9007199254740991, 1e400]').warnings).toHaveLength(1)
  })
})

describe('format', () => {
  it('keeps literals as written and is reversible', () => {
    const src = '{"b":1.0,"a":[12345678901234567890,"\\u00e9",{}],"b":[]}'
    expect(format(root(src), '  ')).toBe('{\n  "b": 1.0,\n  "a": [\n    12345678901234567890,\n    "\\u00e9",\n    {}\n  ],\n  "b": []\n}')
    expect(minify(root(format(root(src), '\t')))).toBe(src)
  })
  it('matches JSON.stringify layout', () => {
    const v = { x: [1, { y: null }], z: 'q' }
    expect(format(root(JSON.stringify(v)), '  ')).toBe(JSON.stringify(v, null, 2))
  })
  it('sorts keys at every level', () => {
    expect(minify(root('{"b":{"d":1,"c":2},"a":0}'), true)).toBe('{"a":0,"b":{"c":2,"d":1}}')
  })
})

describe('csv', () => {
  it('flattens objects and fills gaps', () => {
    expect(toCsv(toTable(root('[{"a":1,"b":{"c":"x"}},{"a":null,"d":[1,2]}]')))).toBe('a,b.c,d\r\n1,x,\r\n,,"[1,2]"')
  })
  it('quotes what needs quoting', () => {
    expect(toCsv(toTable(root('[{"a":"x,y","b":"say \\"hi\\"","c":"1\\n2"}]')))).toBe('a,b,c\r\n"x,y","say ""hi""","1\n2"')
  })
  it('unwraps a list and accepts plain values', () => {
    expect(toCsv(toTable(root('{"total":1,"data":[{"id":12345678901234567890}]}')))).toBe('id\r\n12345678901234567890')
    expect(toCsv(toTable(root('{"a":{"list":[{"id":1}]},"b":2}')))).toBe('id\r\n1')
    expect(toTable(root('{"a":[{"x":1}],"b":[{"y":2}]}')).columns).toEqual(['a', 'b'])
    expect(toCsv(toTable(root('[1,"a"]')))).toBe('value\r\n1\r\na')
  })
})

describe('diff', () => {
  const d = (a: string, b: string) => diff(root(a), root(b))
  it('ignores key order and number spelling', () => {
    expect(d('{"a":1,"b":2}', '{"b":2.0,"a":1}')).toEqual([])
    expect(d('12345678901234567890', '12345678901234567891')).toHaveLength(1)
  })
  it('reports an inserted item once', () => {
    expect(d('[1,2,3]', '[0,1,2,3]')).toEqual([{ kind: 'added', path: '$[0]', after: '0' }])
    expect(d('[1,2,3]', '[1,3]')).toEqual([{ kind: 'removed', path: '$[1]', before: '2' }])
  })
  it('goes inside changed items', () => {
    expect(d('[{"id":1,"n":"a"},{"id":2}]', '[{"id":1,"n":"b"},{"id":2}]')).toEqual([
      { kind: 'changed', path: '$[0].n', before: '"a"', after: '"b"' },
    ])
  })
  it('handles added, removed and type changes', () => {
    expect(d('{"a":1,"b":[]}', '{"b":{},"c d":1}').map((c) => [c.kind, c.path])).toEqual([
      ['removed', '$.a'], ['changed', '$.b'], ['added', '$["c d"]'],
    ])
  })
})

it('builds JSONPath steps', () => expect(step(step('$', 'a-b'), 0)).toBe('$["a-b"][0]'))
