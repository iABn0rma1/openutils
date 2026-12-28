import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { contrast } from '../tools/design/color'

const vars = (css: string, selector: string) => {
  const at = css.indexOf(`\n${selector} {`)
  const body = css.slice(at, css.indexOf('}', at))
  return Object.fromEntries([...body.matchAll(/--([\w-]+): (#[\da-f]{6})/g)].map((m) => [m[1], m[2]]))
}
const site = readFileSync('src/index.css', 'utf8')
const worlds = readFileSync('src/components/worlds.css', 'utf8')

describe.each(['json', 'jwt', 'regex', 'sql', 'api', 'cron', 'prompt', 'arch', 'portfolio', 'focus'])('%s colours', (id) => {
  it.each(['light', 'dark'])('can be read in %s mode', (mode) => {
    const v = { ...vars(site, ':root'), ...(mode === 'dark' && vars(site, '.dark')), ...vars(worlds, `.w-${id}`), ...(mode === 'dark' && vars(worlds, `.dark .w-${id}`)) }
    const pairs = [['stage-ink', 'stage'], ['ink', 'panel'], ['soft', 'panel'], ['soft', 'sunk'], ['accent', 'panel'], ['on-accent', 'accent'], ['ink', 'wash'], ['good', 'good-wash'], ['warn', 'warn-wash'], ['bad', 'bad-wash']]
    for (const [a, b] of pairs) expect(contrast(v[a], v[b]), `${a} on ${b}`).toBeGreaterThanOrEqual(4.5)
  })
})
