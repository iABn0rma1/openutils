import { describe, expect, it } from 'vitest'
import { countWords, fileName, render, slug, titleOf, toggleTask } from './render'
import { buildTable, parseGrid } from './table'
import { WELCOME } from './welcome'

const html = (s: string) => render(s).map((b) => b.html).join('')

describe('render', () => {
  it('covers GitHub-flavoured Markdown', () => {
    expect(html('~~a~~ https://x.test')).toContain('<del>a</del>')
    expect(html('| a | b |\n|:-:|--:|\n| 1 | 2 |')).toContain('<th align="center">a</th>')
    expect(html('- [x] done')).toContain('type="checkbox" checked')
    expect(html('> [!WARNING]\n> Take *care*\n>\n> - one')).toMatch(/alert-warning.*Warning<\/p><p>Take <em>care<\/em><\/p>\s*<ul>/s)
    expect(html('> plain')).toContain('<blockquote>')
    expect(html('```js\nconst a = 1\n```')).toContain('hljs-keyword')
    expect(html('```nope\n<b>\n```')).toContain('&lt;b&gt;')
  })
  it('numbers footnotes in reading order and leaves unknown ones alone', () => {
    const h = html('One[^b] two[^a] again[^b] none[^z].\n\n[^a]: First *note*\n[^b]: Second')
    expect(h).toContain('One<sup><a href="#fn-1" id="fnref-1"')
    expect(h).toContain('[^z]')
    expect(h).toMatch(/<li id="fn-1">Second .*<li id="fn-2">First <em>note<\/em>/s)
    expect(h.match(/id="fnref-1"/g)).toHaveLength(1)
  })
  it('gives headings unique GitHub addresses', () => {
    expect(slug('Hello, World & más!')).toBe('hello-world--más')
    expect(html('# A `b`\n# A b')).toMatch(/id="a-b".*id="a-b-1"/s)
  })
  it('knows where every block starts', () => {
    const src = '# A\n\ntext\nmore\n\n[x]: https://x.test\n\n```mermaid\nflowchart LR\n```\n\n- a\n- b\n'
    const blocks = render(src)
    expect(blocks.map((b) => b.line)).toEqual([1, 3, 8, 12])
    for (const b of blocks) expect(src.slice(b.from, b.from + b.raw.length)).toBe(b.raw)
    expect(blocks[2].diagram).toBe('flowchart LR')
  })
  it('handles the welcome document', () => {
    const blocks = render(WELCOME)
    expect(blocks.filter((b) => b.diagram)).toHaveLength(1)
    expect(new Set(blocks.map((b) => b.key)).size).toBe(blocks.length)
  })
})

describe('toggleTask', () => {
  const src = 'Hi\n\n- [ ] a\n  1. [x] b\n- [ ] c\n'
  const block = render(src)[1]
  it('changes only the chosen task', () => {
    expect(toggleTask(src, block, 1, 3)).toBe('Hi\n\n- [ ] a\n  1. [ ] b\n- [ ] c\n')
    expect(toggleTask(src, block, 2, 3)).toBe('Hi\n\n- [ ] a\n  1. [x] b\n- [x] c\n')
  })
  it('refuses to guess', () => expect(toggleTask(src, block, 0, 2)).toBeNull())
})

describe('tables', () => {
  it('pads, aligns and escapes', () =>
    expect(buildTable([['Name', 'Qty'], ['a|b', '1'], ['x\ny']], ['', 'right'])).toBe('| Name  | Qty |\n| ----- | --: |\n| a\\|b  | 1   |\n| x<br>y |     |'.replace(/Name  /, 'Name   ').replace('----- ', '------ ').replace('a\\|b  ', 'a\\|b   ')))
  it('renders back to the same cells', () => {
    const h = html(buildTable([['A', 'B'], ['1|2', '']], ['center', '']))
    expect(h).toContain('<td align="center">1|2</td><td></td>')
  })
  it('reads spreadsheet cells', () => {
    expect(parseGrid('a\tb\r\n"x\ny"\t"q""q"\r\n')).toEqual([['a', 'b'], ['x\ny', 'q"q']])
    expect(parseGrid('just text')).toBeNull()
  })
})

it('names documents and counts words', () => {
  expect(titleOf('text\n## The **big** [plan](x) ##')).toBe('The big plan')
  expect(titleOf('')).toBe('Untitled')
  expect(fileName('Q3: The Plan!')).toBe('q3-the-plan')
  expect(fileName('???')).toBe('document')
  expect(countWords('Two words\n```\nnot these\n```\n[link](http://x.test/a)')).toBe(3)
})
