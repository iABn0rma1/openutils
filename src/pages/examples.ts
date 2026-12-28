import type { ToolId } from '../site'

/** An expired, made-up token. Its signature is not real. */
const TOKEN = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJhdXRoLmV4YW1wbGUuY29tIiwic3ViIjoidXNlcl80ODIxIiwiZXhwIjoxNzY3MjI1NjAwfQ.c2FtcGxlLW5vdC1yZWFs'

export const EXAMPLES: { name: string; tool: ToolId; text: string }[] = [
  { name: 'Broken JSON', tool: 'json', text: '{\n  "order": 1042,\n  "items": ["mug", "lamp"],\n  "paid": True\n}' },
  { name: 'A risky query', tool: 'sql', text: "UPDATE customers\nSET plan = 'free'" },
  { name: 'A login token', tool: 'jwt', text: TOKEN },
  { name: 'A colour', tool: 'design', text: '#f2542d' },
  { name: 'A schedule', tool: 'cron', text: '30 9 * * 1-5' },
  { name: 'A pattern', tool: 'regex', text: '/^(?<year>\\d{4})-(\\d{2})$/' },
  { name: 'A prompt', tool: 'prompt', text: 'Explain {{topic}} to {{reader=a ten-year-old}} in {{length:one paragraph|five lines}}.' },
  { name: 'Some notes', tool: 'markdown', text: '# Field notes\n\nWe reached the ridge at **06:40**, just before the light.\n\n- Two maps, one of them wrong\n- A flask of coffee' },
]

/** The answer to the first example, so the page is complete before scripts load. */
export const FIRST = {
  tool: 'json' as const, tone: 'bad' as const, headline: 'Broken at line 4, column 11',
  detail: 'Use true, in lower case. This looks like Python output.', state: { text: EXAMPLES[0].text },
}
