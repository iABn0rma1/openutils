import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { routes } from './routes'
import { site, tools, views } from './site'
import { GUIDES as design } from './tools/design/guides'
import { GUIDES as github } from './tools/github/guides'
import { GUIDES as json } from './tools/json/guides'
import { GUIDES as time } from './tools/time/guides'
import { GUIDES as sql } from './tools/sql/guides'

describe('pages in search results', () => {
  it('never repeat a title, description or address', () => {
    for (const k of ['title', 'description', 'path'] as const) expect(new Set(routes.map((r) => r[k])).size, k).toBe(routes.length)
  })
  it.each(routes.map((r) => [r.path, r] as const))('%s fits and has a preview picture', (path, r) => {
    expect(r.title.length, r.title).toBeLessThanOrEqual(65)
    expect(r.description.length, r.description).toBeLessThanOrEqual(160)
    expect(r.description.length).toBeGreaterThan(110)
    expect(r.title.endsWith(`| ${site.name}`)).toBe(true)
    expect(existsSync(`public/og/${path.slice(1) || 'home'}.jpg`)).toBe(true)
  })
  it('every page about one job has a guide of its own', () => {
    expect(Object.keys({ ...design, ...github, ...json, ...sql, ...time }).sort()).toEqual(views.map((v) => v.path).sort())
    for (const v of views) expect(tools.some((t) => t.id === v.tool)).toBe(true)
  })
})
