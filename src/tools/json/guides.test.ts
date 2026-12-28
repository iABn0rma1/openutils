import { jsonpath } from 'json-p3'
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { convert } from '../sql/convert'
import { ODD } from '../sql/guides'
import { toCsv, toTable } from './csv'
import { diff } from './diff'
import { GUIDES } from './guides'
import { parse } from './parse'

const SHOP = JSON.parse('{"store":{"name":"Corner Books","open":true,"books":[{"title":"The Left Hand of Darkness","author":"Ursula K. Le Guin","price":12.5,"stock":{"shelf":4,"warehouse":18}},{"title":"Piranesi","author":"Susanna Clarke","price":9.99,"stock":{"shelf":0,"warehouse":7}},{"title":"Kindred","author":"Octavia E. Butler","price":11,"stock":{"shelf":2,"warehouse":0}}]}}')
const values = (q: string, data: any) => [...jsonpath.query(q, data)].map((n) => n.value)
const changes = (a: string, b: string) => diff(parse(a).root, parse(b).root).map((c) => `${c.kind} ${c.path}`)

describe('what the guides say is true', () => {
  it('every query in the JSONPath cheat sheet works on the example', () => {
    const html = renderToString(GUIDES['/jsonpath-tester']).split('<h2>Why a query')[0]
    const queries = [...html.matchAll(/<li><code>(.*?)<\/code>/g)].map((m) => m[1].replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&').replaceAll('&#x27;', "'"))
    expect(queries.length).toBe(9)
    for (const q of queries) expect(values(q, SHOP).length, q).toBeGreaterThan(0)
    expect(values('$.store.books[?(@.price > 10)]', SHOP)).toHaveLength(2)
    expect(values("$['first name']", { 'first name': 1 })).toEqual([1])
    expect(values('$.store.books.title', SHOP)).toEqual([])
    expect(values('$[?@.id == 7]', [{ id: '7' }])).toEqual([])
  })
  it('compares data, not text', () => {
    expect(changes('{"a":1,"b":2}', '{ "b": 2.0, "a": 1.0 }')).toEqual([])
    expect(changes('{"a":1}', '{"a":"1"}')).toEqual(['changed $.a'])
    expect(changes('[1,2,3]', '[0,1,2,3]')).toEqual(['added $[0]'])
    expect(changes('["a","b","c"]', '["b","c","a"]').map((x) => x.split(' ')[0]).sort()).toEqual(['added', 'removed'])
  })
  it('turns nested data into columns', () => {
    expect(toCsv(toTable(parse('{"page":1,"data":[{"stock":{"shelf":4}},{"tags":[1,2]}]}').root))).toBe('stock.shelf,tags\r\n4,\r\n,"[1,2]"')
    expect(toTable(parse('{"a":[{"x":1}],"b":[{"y":2}]}').root).rows).toHaveLength(1)
    expect(toCsv(toTable(parse('[{"id":12345678901234567890}]').root))).toContain('12345678901234567890')
  })
  it('converts the SQL Server example with nothing left over', () => {
    const r = convert(ODD, 'transactsql', 'postgresql')
    expect(r.todo).toEqual([])
    expect(r.sql).toContain('LIMIT 5')
    expect(r.sql).toContain(`COALESCE("city", 'Unknown')`)
    expect(r.sql).not.toMatch(/GETDATE|LEN\(|\[|TOP/)
  })
})
