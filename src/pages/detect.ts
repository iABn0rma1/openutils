import { relative } from '../lib/time'
import { contrast, parseColor, ratioText } from '../tools/design/color'
import { toolById, type ToolId } from '../site'
import { readName } from '../tools/github/github'
import { CronError, describe, nextRuns, parseCron } from '../tools/cron/cron'
import { JsonError, parse } from '../tools/json/parse'
import { clean, decode, JwtError, status } from '../tools/jwt/decode'
import { explain } from '../tools/regex/explain'
import { human, read, toMs } from '../tools/time/stamp'
import { explainSql } from '../tools/sql/explain'

export interface Answer {
  tool: ToolId
  tone: 'good' | 'warn' | 'bad'
  /** What it is and the main finding. */
  headline: string
  detail: string
  /** Passed to the tool when it opens. */
  state: Record<string, string>
}

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`

/** Works out what someone pasted and says the most useful thing about it. */
export function detect(input: string, now: number, zone: string): Answer | null {
  const text = input.trim()
  if (!text) return null

  if (/^#([\da-f]{3}|[\da-f]{6})$|^(rgb|hsl|oklch)\([^()]*\)$/i.test(text)) {
    const c = parseColor(text)
    if ('hex' in c) {
      const white = contrast(c.hex, '#ffffff')
      const ok = white >= 4.5
      return { tool: 'design', tone: 'good', state: { color: c.hex }, headline: `${ok ? 'White' : 'Black'} text reads best on ${c.hex}`, detail: `White text on it has a contrast of ${ratioText(white)} to 1, and body text needs 4.5. Open it to get a palette, a gradient and more.` }
    }
  }

  if (/^(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*(<!doctype[^>]*>\s*)?<svg[\s>]/i.test(text))
    return { tool: 'design', tone: 'good', state: { svg: input }, headline: `An SVG of ${count(new TextEncoder().encode(input).length, 'byte')}`, detail: 'Shrink it and check that the picture still looks the same.' }

  if (/^(authorization:\s*)?(bearer\s+)?["']?ey[\w-]+\.[\w-]*(\.[\w-]*)*["']?$/i.test(text)) {
    const state = { token: clean(text) }
    try {
      const d = decode(text)
      const s = status(d.payload, now)
      const who = Object.keys(d.payload).length
      const when = s === 'expired' || s === 'current' ? relative((d.payload.exp as number) * 1000, now) : ''
      return {
        tool: 'jwt', tone: s === 'current' ? 'good' : s === 'expired' || s === 'unreadable' ? 'bad' : 'warn', state,
        headline: s === 'expired' ? `This token expired ${when}` : s === 'current' ? `This token expires ${when}` : s === 'early' ? 'This token is not valid yet' : s === 'no-expiry' ? 'This token never expires' : 'This token has an unreadable expiry',
        detail: `It carries ${count(who, 'claim')}. The signature has not been checked.`,
      }
    } catch (e) {
      if (e instanceof JwtError) return { tool: 'jwt', tone: 'bad', state, headline: 'This token is damaged', detail: e.message }
      throw e
    }
  }

  // Two braces and a name are a template, never JSON.
  if (/^[[{]/.test(text) && !/^\{\{\s*[a-z]/i.test(text) && !/^\[[^\]\n]*\]\(/.test(text) && !/^\[[ x]\]/i.test(text)) {
    const state = { text: input }
    try {
      const { root, warnings } = parse(input)
      const size = root.type === 'object' ? count(root.members.length, 'top-level key') : root.type === 'array' ? count(root.items.length, 'item') : ''
      return warnings.length
        ? { tool: 'json', tone: 'warn', state, headline: 'Valid JSON, with something to check', detail: warnings[0].message }
        : { tool: 'json', tone: 'good', state, headline: `Valid JSON with ${size}`, detail: 'Format it, explore it as a tree, query it or turn it into CSV.' }
    } catch (e) {
      if (e instanceof JsonError) return { tool: 'json', tone: 'bad', state, headline: `Broken at line ${e.at.line}, column ${e.at.column}`, detail: e.message }
      throw e
    }
  }

  // Long numbers, dates and IDs with a time inside.
  if (/^-?\d{9,19}(\.\d+)?$|^\d{4}-\d{2}-\d{2}([t ]\d{1,2}:\d{2}\S*( ?[ap]m| utc)?)?$|^[\da-f]{8}-[\da-f]{4}-[167][\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$|^[\da-f]{24}$|^(sun|mon|tue|wed|thu|fri|sat)\w*,? \d.*\d{4} \d.*$/i.test(text)) {
    try {
      const r = read(text, { zone, now })[0]
      const w = human(r.ns, zone)
      return { tool: 'time', tone: 'good', state: { text }, headline: `${w.date}, ${w.time}`, detail: `Read as ${r.name}, shown in ${zone.replaceAll('_', ' ')} time. That is ${relative(toMs(r.ns), now)}.` }
    } catch {
      /* Not a real date: carry on. */
    }
  }

  if (/^@[a-z]+$/i.test(text) || (/^[\d*/,\-?LW#a-z ]+$/i.test(text) && /^[\d*]/.test(text) && !/[a-z]{4}/i.test(text) && text.split(/\s+/).length === 5)) {
    const state = { text }
    try {
      const c = parseCron(text)
      const next = nextRuns(c.text, zone, now, 1)[0]
      return { tool: 'cron', tone: next ? 'good' : 'bad', state, headline: describe(c.text), detail: next ? `Next run ${relative(next, now)}, in ${zone.replaceAll('_', ' ')} time.` : 'This schedule never runs. The day does not exist in those months.' }
    } catch (e) {
      if (e instanceof CronError) return { tool: 'cron', tone: 'bad', state, headline: 'This schedule will not run', detail: e.message }
      throw e
    }
  }

  const account = /^(?:https?:\/\/)?(?:www\.)?github\.com\/([a-z\d-]{1,39})\/?$/i.exec(text)
  if (account && readName(account[1]))
    return { tool: 'github', tone: 'good', state: { user: account[1] }, headline: `The GitHub account ${account[1]}`, detail: 'See its years, projects and languages as tree rings. Nothing has been requested yet.' }

  if (/^https?:\/\/\S+$/i.test(text) && URL.canParse(text))
    return { tool: 'markdown', tone: 'good', state: { text }, headline: `A link to ${new URL(text).hostname}`, detail: 'Nothing has been requested. Start a page with it.' }

  if (/^(select|with|insert\s+into|update|delete\s+from)\b[\s\S]*\b(select|from|set|values)\b|^delete\s+from\s+\S/i.test(text)) {
    const x = explainSql(text, 'postgresql')
    if (x)
      return x.warnings.length
        ? { tool: 'sql', tone: 'warn', state: { sql: input, tab: 'explain' }, headline: 'Check this query before you run it', detail: x.warnings[0] }
        : { tool: 'sql', tone: 'good', state: { sql: input, tab: 'explain' }, headline: `A query in ${count(x.steps.length, 'step')}`, detail: x.steps.map((s) => s.title).join(', then ').replace(/, then (\w)/g, (_, c: string) => `, then ${c.toLowerCase()}`) + '.' }
  }

  const literal = /^\/(.+)\/([a-z]*)$/s.exec(text)
  const pattern = literal?.[1] ?? text
  if (literal || (!/\s{2}|\n/.test(text) && /\\[dwsbDWSB]|\(\?|\[[^\]]+\][+*{?]|^\^.*\$$/.test(text))) {
    const flags = [...new Set(literal?.[2] ?? '')].filter((f) => 'gimsuy'.includes(f)).join('')
    const state = { source: pattern, flags: literal ? flags : 'g', text: '' }
    try {
      const lines = explain(pattern, flags).filter((l) => l.depth === 0)
      const more = lines.length > 4
      return { tool: 'regex', tone: 'good', state, headline: 'A regular expression', detail: `${lines.slice(0, 4).map((l, i) => (i ? l.text[0].toLowerCase() + l.text.slice(1) : l.text)).join('; ')}${more ? '; and more' : ''}.` }
    } catch (e) {
      return { tool: 'regex', tone: 'bad', state, headline: 'This pattern is not valid', detail: `${(e as Error).message.replace(/^Invalid regular expression: .*\/[a-z]*: /, '')}.` }
    }
  }

  const words = text.split(/\s+/).length
  return { tool: 'markdown', tone: 'good', state: { text: input }, headline: /^#{1,6} |\n#{1,6} |^[-*] |\*\*|\]\(/.test(text) ? 'Markdown, ready to be a page' : 'Words, ready to be a page', detail: `${count(words, 'word')}. ${toolById('markdown').name} turns them into something worth sending.` }
}
