import { describe, expect, it } from 'vitest'
import { render } from './entry-server'
import { routes } from './routes'

/**
 * What people type to find each page. The first must be in the title or the heading, word for word.
 * Every other one must have all its words somewhere on the page, where a search engine can read them.
 */
const SEARCHES: Record<string, string[]> = {
  '/': ['online developer tools', 'free developer tools', 'json formatter', 'jwt decoder', 'regex tester', 'unix timestamp converter', 'cron expression generator', 'sql playground', 'web developer utilities', 'coding tools online'],
  '/json-studio': ['json formatter', 'json validator', 'json viewer', 'json beautifier', 'pretty print json', 'json minify', 'json lint', 'json parser online', 'json tree viewer', 'fix invalid json'],
  '/json-diff': ['json diff', 'compare json', 'json compare online', 'compare two json files', 'json difference checker'],
  '/json-to-csv': ['json to csv', 'convert json to csv', 'json to excel', 'json array to csv', 'nested json to csv', 'json to google sheets'],
  '/jsonpath-tester': ['jsonpath tester', 'jsonpath evaluator', 'jsonpath online', 'jsonpath filter', 'jsonpath cheat sheet', 'jsonpath syntax examples'],
  '/unix-timestamp-converter': ['unix timestamp converter', 'unix timestamp', 'epoch converter', 'epoch time', 'timestamp to date', 'date to timestamp', 'posix time', 'milliseconds to date', 'unix time to human readable date', 'convert epoch to datetime', 'utc timestamp', 'time converter', '2038 problem', '13 digit timestamp', 'nanoseconds', 'gps time', 'julian day', 'cocoa core data timestamp', 'chrome webkit timestamp', 'timestamp decoder'],
  '/current-unix-timestamp': ['current unix timestamp', 'epoch time now', 'current epoch time', 'current timestamp in milliseconds', 'get current timestamp javascript', 'python current timestamp', 'unix time now'],
  '/date-to-unix-timestamp': ['date to unix timestamp', 'date to epoch', 'convert date to timestamp', 'datetime to epoch converter', 'date to milliseconds'],
  '/iso-8601-converter': ['iso 8601', 'iso 8601 converter', 'rfc 3339 timestamp', 'iso date to unix timestamp', 'iso week date', 'iso 8601 format example', 'utc z time'],
  '/sql-timestamp-converter': ['sql timestamp', 'unix timestamp to datetime sql', 'mysql from_unixtime', 'postgres to_timestamp', 'sql server epoch to datetime', 'sqlite unixepoch', 'timestamp vs datetime', 'bigquery timestamp_seconds', 'snowflake to_timestamp', 'oracle epoch to date'],
  '/discord-timestamp-generator': ['discord timestamp generator', 'discord timestamp', 'discord time format', 'discord countdown', 'discord relative time', 'discord time zone'],
  '/excel-date-converter': ['excel serial number to date', 'excel date to unix timestamp', 'excel date number', 'convert excel serial date', 'google sheets date number', 'excel 1904 date'],
  '/windows-filetime-converter': ['filetime', 'ldap timestamp converter', 'active directory timestamp', 'lastlogon converter', '18 digit timestamp', 'pwdlastset to date', 'windows nt time', 'accountexpires never'],
  '/dotnet-ticks-converter': ['ticks to datetime', '.net ticks converter', 'c# ticks to date', 'datetime ticks to unix', 'ticks converter'],
  '/uuid-timestamp-extractor': ['uuid', 'uuid to timestamp', 'uuid v7 timestamp', 'uuid v1 date', 'objectid to timestamp', 'snowflake id to timestamp', 'ulid decoder', 'discord id creation date', 'mongodb objectid date'],
  '/markdown-studio': ['online markdown editor', 'markdown live preview', 'markdown to pdf', 'markdown to html', 'markdown viewer', 'github markdown preview', 'markdown table generator', 'mermaid diagram editor', 'readme editor'],
  '/architecture-diagram-builder': ['architecture diagram', 'aws architecture diagram tool', 'azure diagram', 'gcp architecture diagram', 'cloud diagram maker', 'system design diagram online', 'draw architecture diagram free', 'export png svg'],
  '/design-toolkit': ['css', 'css generator', 'color palette', 'css gradient', 'box shadow', 'contrast checker', 'tailwind colors generator', 'svg optimizer', 'design tools for developers'],
  '/color-palette-generator': ['color palette generator', 'tailwind color generator', 'color shades generator', 'palette from one color', 'color scheme css variables', 'hex color palette', 'oklch palette'],
  '/css-gradient-generator': ['css gradient generator', 'linear gradient', 'radial gradient css', 'conic gradient', 'gradient background css', 'tailwind gradient'],
  '/contrast-checker': ['contrast checker', 'color contrast checker', 'wcag contrast', 'accessibility color checker', 'contrast ratio calculator', 'wcag aa aaa'],
  '/box-shadow-generator': ['box shadow generator', 'css box shadow', 'layered shadow css', 'smooth shadow', 'tailwind shadow', 'inset shadow'],
  '/border-radius-generator': ['border radius', 'css border radius generator', 'css blob generator', 'squircle css', 'rounded corners css'],
  '/svg-optimizer': ['svg optimizer', 'compress svg', 'svg minifier', 'svgo online', 'reduce svg file size', 'clean svg'],
  '/github-profile-analyzer': ['github profile analyzer', 'github stats', 'github profile score', 'github top languages', 'github user statistics', 'github repository stats', 'analyze github account'],
  '/github-profile-widget': ['github readme stats', 'github profile readme', 'github stats card', 'github readme widget', 'github profile card', 'github profile readme generator', 'animated github readme'],
  '/focus-dashboard': ['pomodoro timer', 'online pomodoro timer', 'focus timer', 'study timer', 'habit tracker', 'task list', '25 minute timer', 'productivity app', 'work timer with breaks'],
  '/mock-api-generator': ['mock api', 'fake rest api', 'mock api generator', 'json server', 'mock server', 'dummy json data', 'fake api for testing', 'test data generator', 'mock rest api online'],
  '/jwt-inspector': ['jwt decoder', 'jwt decode online', 'json web token decoder', 'jwt parser', 'jwt expiration checker', 'bearer token decoder', 'jwt claims', 'jwt debugger', 'invalid signature'],
  '/regex-playground': ['regex tester', 'regular expression tester', 'regex explainer', 'javascript regex', 'regex checker online', 'regex replace', 'regex email validation', 'regex cheat sheet', 'regexp test'],
  '/cron-builder': ['cron expression generator', 'crontab generator', 'cron schedule', 'cron job every 5 minutes', 'cron expression explained', 'cron next run time', 'crontab syntax', 'cron maker', 'cron parser', 'github actions cron'],
  '/sql-studio': ['sql playground', 'run sql online', 'sql editor online', 'sqlite online', 'practice sql', 'sql compiler', 'sql query tester', 'learn sql', 'sql formatter'],
  '/sql-formatter': ['sql formatter', 'beautify sql', 'format sql online', 'sql pretty print', 'sql query formatter mysql', 'postgresql formatter', 'sql validator', 'sql beautifier'],
  '/sql-converter': ['sql converter', 'mysql to postgresql', 'sql server to postgresql', 'convert sql query', 'sql dialect translator', 'sqlite to mysql', 'tsql to mysql'],
}

const words = (s: string) => s.toLowerCase().replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ')
/** The shared menu and footer name every tool, so only the page's own part counts. */
const own = (html: string) => /<main[\s\S]*?<\/main>/.exec(html)![0].replace(/<h2[^>]*>(More from|Goes well with)[\s\S]*$/, '')

describe('the words people search for', () => {
  it('are listed for every page', () => expect(Object.keys(SEARCHES).sort()).toEqual(routes.map((r) => r.path).sort()))
  it.each(routes.map((r) => [r.path, r] as const))('are on %s', async (path, r) => {
    const html = await render(r)
    const h1 = words(/<h1[\s\S]*?<\/h1>/.exec(html)![0]).replace(' : ', ': ')
    const page = words(`${r.title} ${r.description} ${own(html)}`)
    const [main, ...rest] = SEARCHES[path]
    const missing = rest.flatMap((q) => q.split(' ').filter((w) => !page.includes(w)).map((w) => `${q} → ${w}`))
    expect({ main: `${r.title} ${h1}`.toLowerCase().replaceAll(':', '').includes(main) ? '' : main, missing }).toEqual({ main: '', missing: [] })
  })
})
