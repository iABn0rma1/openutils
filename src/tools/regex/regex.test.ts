import { describe, expect, it } from 'vitest'
import { explain } from './explain'
import { groupNames, run } from './run'
import { templates } from './templates'

const job = (source: string, flags: string, text: string, replacement = '') => run({ source, flags, text, replacement, cases: [] })

describe('run', () => {
  it('finds matches and named groups', () => {
    const r = job('(?<a>\\w)(\\d)?', 'g', 'x1 y')
    expect(r.hits.map((h) => h.text)).toEqual(['x1', 'y'])
    expect(r.hits[1].groups).toEqual([{ name: 'a', text: 'y' }, { name: '2', text: undefined }])
  })
  it('handles empty matches without looping', () => expect(job('x*', 'g', 'ab').hits).toHaveLength(3))
  it('stops after one match without g', () => expect(job('a', '', 'aaa').hits).toHaveLength(1))
  it('replaces', () => expect(job('(a)(b)', 'g', 'abab', '$2$1').replaced).toBe('baba'))
  it('tests each case from the start', () => {
    const cases = ['a', 'a', 'b'].map((text) => ({ text, shouldMatch: true }))
    expect(run({ source: 'a', flags: 'g', text: '', replacement: '', cases }).cases).toEqual([true, true, false])
  })
})

it('reads group names, skipping escapes, classes and lookbehinds', () =>
  expect(groupNames('\\((a)[(](?<n>b)(?:c)(?<=d)(?<!e)(f)')).toEqual(['', 'n', '']))

describe('explain', () => {
  const texts = (s: string, f = '') => explain(s, f).map((l) => l.text)
  it('describes common patterns', () => {
    expect(texts('^\\d{4}-[a-c_]+?$')).toEqual(['Start of the text', 'A digit, exactly 4 times', 'A hyphen', 'One of a to c or an underscore, one or more times, as few as possible', 'End of the text'])
    expect(texts('cat|dog')).toEqual(['Option 1', 'The text "cat"', 'Option 2', 'The text "dog"'])
    expect(texts('(?<n>a)(?!b)')).toEqual(['Capture as "n"', '"a"', 'Must not be followed by', '"b"'])
  })
  it('follows flags', () => {
    expect(texts('^', 'm')).toEqual(['Start of a line'])
    expect(texts('.', 's')).toEqual(['Any character'])
  })
  it('throws on invalid patterns', () => expect(() => explain('(', '')).toThrow())
})

describe('templates', () => {
  it.each(templates)('$name works as described', (t) => {
    const cases = [...t.pass, ...t.fail].map((text) => ({ text, shouldMatch: true }))
    expect(run({ ...t, cases }).cases).toEqual([...t.pass.map(() => true), ...t.fail.map(() => false)])
    expect(run({ ...t, cases }).hits.length).toBeGreaterThan(0)
    expect(explain(t.source, t.flags).length).toBeGreaterThan(0)
  })
})
