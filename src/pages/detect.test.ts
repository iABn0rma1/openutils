import { expect, it } from 'vitest'
import { sampleToken } from '../tools/jwt/decode'
import { detect } from './detect'
import { EXAMPLES, FIRST } from './examples'

const now = Date.UTC(2026, 11, 28, 12)
const d = (s: string) => detect(s, now, 'UTC')

it.each<[string, string, string]>([
  ['{"a":1}', 'json', '1 top-level key'], ['[1,]', 'json', 'line 1, column 3'], ['{"id":12345678901234567890}', 'json', 'check'],
  ['*/5 * * * *', 'cron', 'Every 5 minutes'], ['0 0 30 2 *', 'cron', 'February'], ['61 * * * *', 'cron', 'will not run'], ['@daily', 'cron', '12:00 AM'],
  ['1767225600', 'time', 'Thursday, 1 January 2026'], ['2026-01-01T05:30:00+05:30', 'time', '00:00:00'], ['507f1f77bcf86cd799439011', 'time', '2012'], ['Thu, 05 Mar 2026 14:07:09 GMT', 'time', '5 March 2026'], ['2026-13-45', 'markdown', 'Words'],
  ['https://api.test/x?y=1', 'markdown', 'api.test'], ['DELETE FROM users', 'sql', 'Check'], ['select a from t', 'sql', '2 steps'],
  ['/^\\d+$/g', 'regex', 'regular'], ['^[a-z]+$', 'regex', 'regular'], ['/(/', 'regex', 'not valid'], ['\\bfoo\\b', 'regex', 'regular'],
  ['# Hi\n\nthere', 'markdown', 'Markdown'], ['Just a sentence here now', 'markdown', 'Words'], ['[link](http://x.test) and more', 'markdown', 'Markdown'],
  ['#ffcc00', 'design', 'Black text'], ['rgb(10, 20, 30)', 'design', 'White text'], ['<svg><g/></svg>', 'design', '15 bytes'], ['#12345', 'markdown', 'Words'],
  ['https://github.com/torvalds', 'github', 'torvalds'], ['https://github.com/torvalds/linux', 'markdown', 'github.com'],
  ['Tell me about {{topic}}', 'markdown', 'Words'], ['{{who}} asks {{who}} for {{what}}', 'markdown', 'Words'], ['{{"a":1}}', 'json', 'Broken'],
  ['Select a seat from the list and set it', 'sql', ''], ['5 people came to dinner', 'markdown', 'Words'], ['a.b.c', 'markdown', 'Words'],
])('%s is %s', (s, tool, head) => {
  expect(d(s)?.tool).toBe(tool)
  expect(d(s)?.headline).toContain(head)
})
it('reads tokens', () => {
  expect(d(sampleToken(now))).toMatchObject({ tool: 'jwt', tone: 'good' })
  expect(d(`Bearer ${sampleToken(now - 1e8)}`)?.headline).toContain('expired')
  expect(d('eyJhbGciOi.abc')).toMatchObject({ tool: 'jwt', tone: 'bad' })
  expect(d('  ')).toBeNull()
})
it('sends every example to its own tool', () => {
  expect(d(EXAMPLES[0].text)).toEqual(FIRST)
  for (const x of EXAMPLES) expect(d(x.text)?.tool, x.name).toBe(x.tool)
})
