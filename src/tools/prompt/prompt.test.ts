import { marked } from 'marked'
import { describe, expect, it } from 'vitest'
import { compare } from './diff'
import { categories, fileName, merge, readPrompts, saveVersion, starter, toJson, toMarkdown } from './library'
import { blanks, fill, parseTemplate, words } from './template'

const names = (s: string) => blanks(parseTemplate(s)).map((b) => b.name)

describe('templates', () => {
  it('finds blanks, defaults and choices', () => {
    const [a, b, c] = blanks(parseTemplate('{{ topic }} {{length = 200 words}} {{tone: warm | formal |warm| }}'))
    expect(a).toMatchObject({ name: 'topic', initial: '', choices: [] })
    expect(b).toMatchObject({ name: 'length', initial: '200 words' })
    expect(c).toMatchObject({ name: 'tone', initial: 'warm', choices: ['warm', 'formal'] })
  })
  it('leaves everything else alone', () => {
    for (const s of ['{topic}', '{{}}', '{{1a}}', '{{a', 'a}} {{', '{{a\nb}}', '{ {a} }', 'const x = {{ a: 1 }', '']) expect(fill(parseTemplate(s), { a: 'X', topic: 'X' }), s).toBe(s)
    expect(names('{{größe}} {{日本}} {{a-b c_1}}')).toEqual(['größe', '日本', 'a-b c_1'])
  })
  it('keeps escaped braces as text', () => {
    expect(fill(parseTemplate('Use \\{{name}} for {{name}}'), { name: 'Ada' })).toBe('Use {{name}} for Ada')
  })
  it('fills every copy of a blank, and shares one default', () => {
    expect(fill(parseTemplate('{{a}} and {{a=1}} and {{b}}'), {})).toBe('1 and 1 and {{b}}')
    expect(fill(parseTemplate('{{a}} {{a}}'), { a: '$& {{b}}' })).toBe('$& {{b}} $& {{b}}')
  })
  it('is not fooled by names every object has', () => expect(fill(parseTemplate('{{constructor}} {{toString}}'), {})).toBe('{{constructor}} {{toString}}'))
  it('points at the right place in the text', () => {
    const s = 'x {{a}} \\{{b}} {{c}}'
    expect(parseTemplate(s).flatMap((p) => (p.kind === 'blank' ? [s.slice(p.from, p.to)] : []))).toEqual(['{{a}}', '{{c}}'])
  })
  it('counts words', () => expect(words("Don't count -- this: 3 well-known words")).toBe(6))
  it('stays fast on hostile text', () => {
    const t = performance.now()
    parseTemplate('{{a'.repeat(30_000))
    parseTemplate('{{a=' + ' '.repeat(50_000))
    expect(performance.now() - t).toBeLessThan(1500)
  })
})

describe('comparing', () => {
  const side = (parts: ReturnType<typeof compare>, not: string) => parts.filter((p) => p.kind !== not).map((p) => p.text).join('')
  it('marks only the words that changed', () => expect(compare('Be kind to all', 'Be very kind to some')).toEqual([
    { kind: 'same', text: 'Be ' }, { kind: 'added', text: 'very ' }, { kind: 'same', text: 'kind to ' }, { kind: 'removed', text: 'all' }, { kind: 'added', text: 'some' },
  ]))
  it('shows a changed phrase in one piece', () => expect(compare('an expert developer', 'a senior TypeScript developer')).toEqual([
    { kind: 'removed', text: 'an expert' }, { kind: 'added', text: 'a senior TypeScript' }, { kind: 'same', text: ' developer' },
  ]))
  it('can always rebuild both sides', () => {
    const texts = ['', 'a', 'a b c', 'c b a', 'one\n\ntwo', ...starter().map((p) => p.text)]
    for (const a of texts) for (const b of texts) { const d = compare(a, b); expect(side(d, 'added')).toBe(a); expect(side(d, 'removed')).toBe(b) }
  })
  it('copes with very long texts', () => {
    const a = Array.from({ length: 9000 }, (_, i) => `line ${i}\n`).join('')
    const b = a.replace('line 10\n', 'line ten\n').replace('line 8000\n', '')
    const d = compare(a, b)
    expect([side(d, 'added') === a, side(d, 'removed') === b]).toEqual([true, true])
  })
})

describe('library', () => {
  it('survives a round trip through a file', () => expect(readPrompts(JSON.parse(toJson(starter())))).toEqual(starter()))
  it('drops what is not a prompt', () => {
    expect(readPrompts(null)).toEqual([])
    expect(readPrompts({ prompts: 'x' })).toEqual([])
    const [p, q] = readPrompts([{ text: 'a', id: 1, name: {}, versions: [{ text: 5 }, { text: 'v', at: 'x' }, null] }, 7, { name: 'no text' }, { text: 'b', id: 'z' }])
    expect(p).toMatchObject({ name: 'Untitled', category: '', text: 'a', versions: [{ at: 0, note: '', text: 'v' }] })
    expect(q.id).toBe('z')
  })
  it('gives repeated ids new ones', () => expect(new Set(readPrompts([{ text: 'a', id: 'x' }, { text: 'b', id: 'x' }]).map((p) => p.id)).size).toBe(2))
  it('merges without copies', () => {
    const r = merge(starter(), [...starter(), { ...starter()[0], text: 'new' }])
    expect(r.added).toHaveLength(1)
    expect(new Set(r.prompts.map((p) => p.id)).size).toBe(r.prompts.length)
  })
  it('saves a version only when something changed', () => {
    const p = starter()[0]
    expect(saveVersion(p, 1)).toBe(p)
    expect(saveVersion({ ...p, text: 'x' }, 1).versions).toHaveLength(3)
  })
  it('puts uncategorised prompts last', () => expect(categories([{ ...starter()[0], category: '' }, ...starter()])).toEqual(['Coding', 'Learning', 'Work', 'Writing', 'Other']))
  it('writes Markdown that reads back exactly', () => {
    const text = 'Use ```js\nx\n``` and ````'
    const code = marked.lexer(toMarkdown([{ ...starter()[0], name: '# *odd* <b>', text }])).filter((t) => t.type === 'code')
    expect(code).toHaveLength(1)
    expect((code[0] as { text: string }).text).toBe(text)
  })
  it('makes safe file names', () => expect([fileName('Code review: v2!'), fileName('../..'), fileName('日本')]).toEqual(['code-review-v2', 'prompt', '日本']))
})
