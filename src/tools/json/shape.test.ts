import { expect, it } from 'vitest'
import { parse } from './parse'
import { shape } from './shape'

const of = (s: string) => shape(parse(s).root)
it('sizes blocks by the values inside them', () => {
  const { blocks, columns } = of('{"a":[1,2,3],"b":null}')
  expect(columns).toBe(3)
  expect(blocks.map((b) => [b.path, b.top, b.height])).toEqual([['$', 0, 100], ['$.a', 0, 75], ['$.b', 75, 25], ['$.a[0]', 0, 25], ['$.a[1]', 25, 25], ['$.a[2]', 50, 25]])
  expect(blocks[1].value).toBe('3 items')
})
it('handles a single value and empty containers', () => {
  expect(of('5').blocks).toHaveLength(1)
  expect(of('{"a":{},"b":[]}').blocks.filter((b) => b.leaf)).toHaveLength(2)
})
it('says how much it left out, and survives huge or deep documents', () => {
  const wide = of(JSON.stringify(Array.from({ length: 5000 }, (_, i) => i)))
  expect(wide.blocks).toHaveLength(1)
  expect(wide.hidden).toBe(5000)
  expect(of('['.repeat(400) + ']'.repeat(400)).columns).toBe(7)
})
