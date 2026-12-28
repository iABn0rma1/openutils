/** Moments are nanoseconds since 1970 in UTC, as a BigInt, so no digit is ever rounded away. */
const S = 1_000_000_000n
const DAY = 86_400n * S

export class StampError extends Error {}

/** BigInt division that rounds down, also before 1970. */
export const floorDiv = (a: bigint, b: bigint) => (a % b !== 0n && a < 0n !== b < 0n ? a / b - 1n : a / b)
const mod = (a: bigint, b: bigint) => ((a % b) + b) % b
export const toMs = (ns: bigint) => Number(floorDiv(ns, 1_000_000n))
const pad = (n: number | bigint, w = 2) => String(n).padStart(w, '0')

function civil(y: number, mo = 1, d = 1, h = 0, mi = 0, s = 0, frac = ''): bigint {
  const wrong = (what: string) => new StampError(what)
  if (mo < 1 || mo > 12) throw wrong(`There is no month ${mo}.`)
  const last = new Date(Date.UTC(2000 + (((y % 400) + 400) % 400), mo, 0)).getUTCDate()
  if (d < 1 || d > last) throw wrong(`${MONTHS[mo - 1]} ${y} has no day ${d}. It has ${last} days.`)
  if (h > 24 || (h === 24 && (mi || s))) throw wrong(`There is no hour ${h}. Hours run from 0 to 23.`)
  if (mi > 59) throw wrong(`There is no minute ${mi}. Minutes run from 0 to 59.`)
  if (s > 60) throw wrong(`There is no second ${s}. Seconds run from 0 to 59.`)
  const t = new Date(0)
  t.setUTCFullYear(y, mo - 1, d)
  return BigInt(t.getTime()) * 1_000_000n + BigInt(h * 3600 + mi * 60 + s) * S + BigInt(frac.slice(0, 9).padEnd(9, '0'))
}

const LONG_AGO = { 1: civil(1), 1601: civil(1601), 1900: civil(1900), 1904: civil(1904), 1960: civil(1960), 1980: civil(1980, 1, 6), 2000: civil(2000), 2001: civil(2001) }
const EXCEL = civil(1899, 12, 30)

/** When GPS time moved one more second ahead of UTC. */
const LEAPS = ['1981-07', '1982-07', '1983-07', '1985-07', '1988-01', '1990-01', '1991-01', '1992-07', '1993-07', '1994-07', '1996-01', '1997-07', '1999-01', '2006-01', '2009-01', '2012-07', '2015-07', '2017-01']
  .map((x) => civil(Number(x.slice(0, 4)), Number(x.slice(5))))
const leaps = (ns: bigint) => BigInt(LEAPS.filter((l) => ns >= l).length)

export interface Unit {
  id: string
  name: string
  /** Where people meet it. */
  used: string
  /** Nanoseconds in one unit, and the moment that counts as zero. */
  size: bigint
  zero: bigint
  /** Numbers that are most likely this format. */
  likely: [number, number]
  /** Decimals worth writing. */
  places?: number
}

const years = (size: bigint, zero: bigint, from = 2000, to = 2050): [number, number] => [Number((civil(from) - zero) / size), Number((civil(to) - zero) / size)]
const unit = (id: string, name: string, used: string, size: bigint, zero: bigint, likely = years(size, zero), places?: number): Unit => ({ id, name, used, size, zero, likely, places })

/** Formats that are a plain number, the likeliest first. */
export const UNITS: Unit[] = [
  unit('s', 'Unix seconds', 'Unix, PHP, Python, MySQL, JWT', S, 0n, [1e8, 4_102_444_800]),
  unit('ms', 'Unix milliseconds', 'JavaScript, Java, MongoDB', 1_000_000n, 0n, [1e11, 4_102_444_800_000]),
  unit('us', 'Unix microseconds', 'PostgreSQL, BigQuery, Python', 1000n, 0n, [1e15, 4_102_444_800_000_000]),
  unit('ns', 'Unix nanoseconds', 'Go, InfluxDB, OpenTelemetry', 1n, 0n),
  unit('filetime', 'Windows FILETIME', 'Windows files, Active Directory, LDAP', 100n, LONG_AGO[1601]),
  unit('ticks', '.NET ticks', 'C#, DateTime.Ticks', 100n, LONG_AGO[1]),
  unit('webkit', 'Chrome / WebKit time', 'Chrome history and cookies', 1000n, LONG_AGO[1601]),
  unit('excel', 'Excel serial date', 'Excel, Google Sheets, OLE Automation', DAY, EXCEL, undefined, 6),
  unit('mjd', 'Modified Julian Day', 'Astronomy, satellites', DAY, civil(1858, 11, 17), undefined, 6),
  unit('jd', 'Julian Day', 'Astronomy, SQLite julianday()', DAY, civil(1858, 11, 17) - 2_400_000n * DAY - DAY / 2n, undefined, 6),
  unit('days', 'Unix days', 'Parquet, Arrow, BigQuery UNIX_DATE', DAY, 0n),
  unit('cocoa', 'Apple Cocoa time', 'iOS, macOS, Core Data', S, LONG_AGO[2001], years(S, LONG_AGO[2001], 2005)),
  unit('gps', 'GPS time', 'GPS receivers', S, LONG_AGO[1980]),
  unit('sasdt', 'SAS datetime', 'SAS', S, LONG_AGO[1960]),
  unit('hfs', 'Classic Mac time', 'HFS+, MP4 and QuickTime files', S, LONG_AGO[1904]),
  unit('ntp', 'NTP time', 'Network time servers', S, LONG_AGO[1900]),
  unit('pg', 'PostgreSQL internal', 'Binary protocol and WAL', 1000n, LONG_AGO[2000], years(1000n, LONG_AGO[2000], 2005)),
  unit('excel1904', 'Excel for Mac 1904 date', 'Old Mac workbooks', DAY, LONG_AGO[1904], undefined, 6),
  unit('cocoans', 'Apple nanoseconds', 'iMessage database', 1n, LONG_AGO[2001], years(1n, LONG_AGO[2001], 2005)),
  unit('sasd', 'SAS date', 'SAS', DAY, LONG_AGO[1960]),
]

export const unitById = (id: string) => UNITS.find((u) => u.id === id)

function fromUnit(u: Unit, digits: string): bigint {
  const m = /^([+-]?)(\d*)(?:\.(\d*))?$/.exec(digits)!
  const frac = (m[3] ?? '').slice(0, 18)
  const scaled = (BigInt(m[2] || '0') * 10n ** BigInt(frac.length) + BigInt(frac || '0')) * u.size
  const p = 10n ** BigInt(frac.length)
  // A day split into decimals is never exact, so it is rounded to the nearest millisecond.
  let n = u.size === DAY && frac ? ((scaled / p + 500_000n) / 1_000_000n) * 1_000_000n : scaled / p
  if (m[1] === '-') n = -n
  const at = n + u.zero
  if (u.id !== 'gps') return at
  const guess = at - leaps(at) * S
  return at - leaps(guess) * S
}

function toUnit(u: Unit, ns: bigint): string {
  const n = ns - u.zero + (u.id === 'gps' ? leaps(ns) * S : 0n)
  if (!u.places) return String(floorDiv(n, u.size))
  const k = 10n ** BigInt(u.places)
  const all = floorDiv(n * k + u.size / 2n, u.size)
  const sign = all < 0n ? '-' : ''
  const a = all < 0n ? -all : all
  return `${sign}${a / k}.${pad(a % k, u.places)}`.replace(/\.?0+$/, '')
}

/* Time zones */

const cache = new Map<string, Intl.DateTimeFormat>()
export function isZone(z: string) {
  try {
    new Intl.DateTimeFormat('en', { timeZone: z })
    return true
  } catch {
    return false
  }
}
/** How far the clocks in a zone are ahead of UTC, in seconds. */
export function offsetAt(ms: number, zone: string): number {
  if (zone === 'UTC') return 0
  let f = cache.get(zone)
  if (!f) cache.set(zone, (f = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', era: 'short', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' })))
  const p = Object.fromEntries(f.formatToParts(ms).map((x) => [x.type, x.value]))
  const t = new Date(0)
  t.setUTCFullYear(p.era === 'BC' ? 1 - Number(p.year) : Number(p.year), Number(p.month) - 1, Number(p.day))
  t.setUTCHours(Number(p.hour), Number(p.minute), Number(p.second))
  return Math.round((t.getTime() - Math.floor(ms / 1000) * 1000) / 1000)
}

/** Turns what a clock on the wall says into a moment. */
function fromWall(wall: bigint, zone: string): { ns: bigint; note?: string } {
  const at = (off: number) => wall - BigInt(off) * S
  const ms = toMs(wall)
  const offs = [...new Set([offsetAt(ms - 864e5, zone), offsetAt(ms + 864e5, zone)])]
  const fit = offs.filter((o) => offsetAt(toMs(at(o)), zone) === o)
  if (fit.length === 2) return { ns: at(fit[0]), note: `This time happened twice in ${zone.replaceAll('_', ' ')}, because the clocks went back. This is the first one.` }
  if (fit.length === 1) return { ns: at(fit[0]) }
  return { ns: at(offs[0]), note: `This time never happened in ${zone.replaceAll('_', ' ')}: the clocks went forward and skipped it.` }
}

/* Reading */

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const ZONES: Record<string, [number, string?]> = {
  z: [0], utc: [0], gmt: [0], ut: [0], est: [-5], edt: [-4], cst: [-6, 'US Central time'], cdt: [-5], mst: [-7], mdt: [-6], pst: [-8], pdt: [-7],
  ist: [5.5, 'India'], bst: [1, 'British Summer Time'], cet: [1], cest: [2], eet: [2], eest: [3], wet: [0], west: [1], msk: [3], jst: [9], kst: [9], sgt: [8], aest: [10], aedt: [11], nzst: [12], nzdt: [13],
}

export interface Reading {
  id: string
  name: string
  ns: bigint
  note?: string
  /** True when the text did not say which time zone it is in. */
  assumed?: boolean
}
export interface Setting { zone: string; now: number }

const LIMIT = 8_640_000_000_000_000n * 1_000_000n
const inRange = (ns: bigint) => ns <= LIMIT && ns >= -LIMIT
const year = (ns: bigint) => new Date(toMs(ns)).getUTCFullYear()

/** Takes off quotes, SQL keywords and function calls, so code can be pasted as it is. */
function unwrap(input: string): string {
  let t = input.trim().replace(/[;,]$/, '').trim()
  const tag = /^<t:(-?\d+)(?::[a-z])?>$/i.exec(t) ?? /^(?:new\s+)?\\?\/?Date\((-?\d+)(?:[+-]\d{4})?\)\\?\/?$/i.exec(t.replace(/^"|"$/g, ''))
  if (tag) return tag[1]
  t = t.replace(/^\{\s*(?:ts|d)\s*('.*')\s*\}$/i, '$1')
  const call = t.replace(/^(?:select\s+)?(?:to_timestamp|from_unixtime|unix_timestamp|unixepoch|to_date|parse_datetime|datetime|date|timestamp|timestamp_seconds|timestamp_millis|timestamp_micros|objectid|isodate|new\s+date|date\.parse)\s*\(\s*(.*?)\s*\)$/i, '$1')
  if (call !== t) t = call.replace(/^(['"`][^'"`]*['"`]|-?\d[\d.]*)\s*,.*$/, '$1')
  t = t.replace(/^(?:timestamptz|timestamp|datetime2|datetimeoffset|datetime|date)\s+(?:with(?:out)? time zone\s+)?(?=['"])/i, '')
  t = t.replace(/^(['"`])(.*)\1(?:::\w+)?$/, '$2')
  return t.trim()
}

function readZone(text: string): { off: number; note?: string } | null {
  const n = /^(?:gmt|utc)?\s*([+-])(\d{1,2})(?::?(\d{2}))?$/i.exec(text)
  if (n) return { off: (n[1] === '-' ? -1 : 1) * (Number(n[2]) * 3600 + Number(n[3] ?? 0) * 60) }
  const z = ZONES[text.toLowerCase()]
  return z ? { off: z[0] * 3600, note: z[1] && `${text.toUpperCase()} is read as ${z[1]}.` } : null
}

function place(id: string, name: string, wall: bigint, zoneText: string | undefined, set: Setting, note?: string): Reading {
  const text = zoneText?.trim()
  if (text) {
    const z = readZone(text)
    if (z) return { id, name, ns: wall - BigInt(z.off) * S, note: note ?? z.note }
    if (/^[a-z]+\/[\w/+-]+$/i.test(text) && isZone(text)) {
      const w = fromWall(wall, text)
      return { id, name, ns: w.ns, note: note ?? w.note }
    }
    throw new StampError(`"${text}" is not a time zone this page knows. Use an offset such as +05:30, or a name such as Asia/Kolkata.`)
  }
  const w = fromWall(wall, set.zone)
  return { id, name, ns: w.ns, note: note ?? w.note, assumed: true }
}

const CLOCK = String.raw`(\d{1,2})(?:[:.](\d{2})(?:[:.](\d{2})(?:[.,:](\d+))?)?)?\s*([ap])?\.?(?:m\b\.?)?`
function clock(m: (string | undefined)[]): [number, number, number, string] {
  let h = Number(m[0] ?? 0)
  if (m[4]) {
    if (h < 1 || h > 12) throw new StampError(`There is no ${h} ${m[4].toUpperCase()}M. With AM or PM, hours run from 1 to 12.`)
    h = (h % 12) + (/p/i.test(m[4]) ? 12 : 0)
  }
  return [h, Number(m[1] ?? 0), Number(m[2] ?? 0), m[3] ?? '']
}
const ZONE = String.raw`(?:\s*(z|[a-z]{2,4}|(?:gmt|utc)?\s*[+-]\d{1,2}(?::?\d{2})?|[a-z]+\/[\w/+-]+))?`
const fullYear = (y: string) => (y.length > 2 ? Number(y) : Number(y) + (Number(y) < 50 ? 2000 : 1900))

function fromText(t: string, set: Setting): Reading[] | null {
  let m: RegExpExecArray | null

  // 2026-01-01T05:30:00.123+05:30, and the same with a space, slashes or a zone name in brackets.
  if ((m = new RegExp(`^([+-]\\d{4,6}|\\d{4})([-/.])(\\d{1,2})\\2(\\d{1,2})(?:(?:t|\\s+|,\\s*)${CLOCK}${ZONE}(?:\\s*\\[([\\w/+-]+)\\])?)?$`, 'i').exec(t))) {
    const c = clock(m.slice(5, 10))
    const iso = m[2] === '-' && /t/i.test(t) && !m[9]
    const wall = civil(Number(m[1]), Number(m[3]), Number(m[4]), ...c)
    return [place(iso ? 'iso' : 'sql', m[5] === undefined ? 'Date' : iso ? 'ISO 8601' : 'SQL date and time', wall, m[10] ?? m[11], set)]
  }
  // 20260101T053000Z
  if ((m = /^(\d{4})(\d{2})(\d{2})t(\d{2})(\d{2})(?:(\d{2})(?:[.,](\d+))?)?\s*(z|[+-]\d{2}:?(?:\d{2})?)?$/i.exec(t)))
    return [place('iso', 'ISO 8601, short form', civil(+m[1], +m[2], +m[3], +m[4], +m[5], +(m[6] ?? 0), m[7]), m[8], set)]
  // 2026-W01-4 and 2026-001
  if ((m = /^(\d{4})-?w(\d{2})(?:-?([1-7]))?$/i.exec(t))) {
    const jan4 = civil(+m[1], 1, 4)
    const monday = jan4 - BigInt((new Date(toMs(jan4)).getUTCDay() + 6) % 7) * DAY
    const wall = monday + BigInt((+m[2] - 1) * 7 + Number(m[3] ?? 1) - 1) * DAY
    if (+m[2] < 1 || isoWeek(wall)[0] !== +m[1]) throw new StampError(`${m[1]} has no week ${+m[2]}.`)
    return [place('week', 'ISO week date', wall, undefined, set)]
  }
  if ((m = /^(\d{4})-(\d{3})$/.exec(t))) {
    const wall = civil(+m[1]) + BigInt(+m[2] - 1) * DAY
    if (+m[2] < 1 || year(wall) !== +m[1]) throw new StampError(`${m[1]} has no day ${+m[2]}.`)
    return [place('ordinal', 'Day of the year', wall, undefined, set)]
  }
  // 1/2/2026, which two halves of the world read differently.
  if ((m = new RegExp(`^(\\d{1,2})([/.-])(\\d{1,2})\\2(\\d{4}|\\d{2})(?:[\\s,t]+${CLOCK}${ZONE})?$`, 'i').exec(t))) {
    const [a, b, y, c] = [+m[1], +m[3], fullYear(m[4]), clock(m.slice(5, 10))]
    const us = () => place('mdy', 'Month first, as in the US', civil(y, a, b, ...c), m![10], set, both ? 'This date can be read two ways. This is month first; day first is listed below.' : undefined)
    const eu = () => place('dmy', 'Day first', civil(y, b, a, ...c), m![10], set, both ? 'This date can be read two ways. This is day first; month first is listed below.' : undefined)
    const both = a <= 12 && b <= 12 && a !== b
    if (both) return m[2] === '/' ? [us(), eu()] : [eu(), us()]
    return [a > 12 || m[2] !== '/' ? eu() : us()]
  }
  // Anything with the month as a word: email, HTTP, logs, Oracle, Date.toString(), ctime.
  const word = /(?:^|[^a-z])(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*/i.exec(t)
  if (word) {
    let rest = t.replace(/\([^)]*\)/g, ' ').replace(/^(?:sun|mon|tue|wed|thu|fri|sat)[a-z]*\.?,?\s+/i, '').replace(/\bat\b|\bof\b/gi, ' ').replace(/(\d)(?:st|nd|rd|th)\b/gi, '$1')
    const month = 'janfebmaraprmayjunjulaugsepoctnovdec'.indexOf(word[1].toLowerCase()) / 3 + 1
    let hms: [number, number, number, string] = [0, 0, 0, '']
    const time = /(?:^|[\s:,t])(\d{1,2})[:.](\d{2})(?:[:.](\d{2})(?:[.,:](\d+))?)?\s*(?:([ap])\.?m\b\.?)?/i.exec(rest) ?? /(?:^|[\s,])(\d{1,2})()()()\s*([ap])\.?m\b\.?/i.exec(rest)
    if (time) {
      hms = clock([time[1], time[2] || undefined, time[3] || undefined, time[4] || undefined, time[5]])
      rest = `${rest.slice(0, time.index)} ; ${rest.slice(time.index + time[0].length)}`
    }
    const zone = /(?:gmt|utc)?\s*[+-]\d{2}:?\d{2}(?=\s|$)|\b[a-z]+\/[a-z_]+\b|\b(?:z|utc|gmt|ut|[ecmp][sd]t|ist|bst|cest|cet|eest|eet|msk|jst|kst|sgt|aest|aedt|nzst|nzdt)\b/i.exec(rest.slice(rest.indexOf(';') + 1))
    if (zone && (time || /^[a-z]/i.test(zone[0]))) rest = rest.replace(zone[0], ' ')
    const d = /(\d{1,2})[\s\-/.]*[a-z]{3,9}\.?[\s\-/,.]*(\d{4}|\d{2})?/i.exec(rest)
    const u = /[a-z]{3,9}\.?\s*(\d{1,2})(?!\d)[\s,]*(\d{4})?/i.exec(rest)
    const four = /(?<!\d)(\d{4})(?!\d)/.exec(rest)
    const yText = d?.[2] ?? u?.[2] ?? four?.[1]
    const dText = d?.[1] ?? u?.[1]
    if (yText && (dText || four)) {
      const wall = civil(fullYear(yText), month, Number(dText ?? 1), ...hms)
      return [place('text', 'Written date', wall, time && zone ? zone[0] : undefined, set)]
    }
  }
  return null
}

const SPAN: Record<string, number> = { second: 1, sec: 1, s: 1, minute: 60, min: 60, m: 60, hour: 3600, hr: 3600, h: 3600, day: 86400, d: 86400, week: 604800, w: 604800 }
function fromWords(t: string, set: Setting): Reading | null {
  const now = BigInt(Math.floor(set.now)) * 1_000_000n
  if (/^(now|now\(\)|current_timestamp|sysdate|getdate\(\)|date\.now\(\))$/i.test(t)) return { id: 'now', name: 'Now', ns: now }
  const day = { yesterday: -1, today: 0, tomorrow: 1 }[t.toLowerCase()]
  if (day !== undefined) {
    const wall = now + BigInt(offsetAt(set.now, set.zone)) * S
    return place('words', 'Start of the day', wall - mod(wall, DAY) + BigInt(day) * DAY, undefined, set)
  }
  const m = /^(?:(in)\s+|now\s*([+-])\s*)?(\d+)\s*([a-z]+?)s?(\s+ago)?$/i.exec(t)
  const size = m && SPAN[m[4].toLowerCase()]
  if (!m || !size || !(m[1] || m[2] || m[5])) return null
  const by = BigInt(m[3]) * BigInt(size) * S
  return { id: 'words', name: 'Counted from now', ns: m[5] || m[2] === '-' ? now - by : now + by }
}

const ULID = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
const SNOWFLAKES = [['discord', 'Discord ID', 1_420_070_400_000n], ['twitter', 'X / Twitter ID', 1_288_834_974_657n]] as const
const flake = (digits: string, epoch: bigint) => ((BigInt(digits) >> 22n) + epoch) * 1_000_000n

/** IDs that have the moment they were made inside them. */
function fromId(t: string): Reading | null {
  const u = /^\{?([\da-f]{8})-([\da-f]{4})-([\da-f])([\da-f]{3})-[89ab][\da-f]{3}-[\da-f]{12}\}?$/i.exec(t)
  if (u) {
    const greg = civil(1582, 10, 15)
    if (u[3] === '7') return { id: 'uuid', name: 'UUID version 7', ns: BigInt(`0x${u[1]}${u[2]}`) * 1_000_000n }
    if (u[3] === '1') return { id: 'uuid', name: 'UUID version 1', ns: BigInt(`0x${u[4]}${u[2]}${u[1]}`) * 100n + greg }
    if (u[3] === '6') return { id: 'uuid', name: 'UUID version 6', ns: BigInt(`0x${u[1]}${u[2]}${u[4]}`) * 100n + greg }
    throw new StampError(`This is a version ${u[3]} UUID, which has no time in it.${u[3] === '4' ? ' Version 4 is random.' : ''} Versions 1, 6 and 7 do.`)
  }
  if (/^[\da-f]{24}$/i.test(t)) return { id: 'objectid', name: 'MongoDB ObjectId', ns: BigInt(`0x${t.slice(0, 8)}`) * S }
  if (/^[0-7][\da-hjkmnp-tv-z]{25}$/i.test(t)) return { id: 'ulid', name: 'ULID', ns: [...t.slice(0, 10).toUpperCase()].reduce((n, c) => n * 32n + BigInt(ULID.indexOf(c)), 0n) * 1_000_000n }
  return null
}

/** Digits that spell out a date: 20260101 and 20260101053000. */
function fromDigits(t: string, set: Setting): Reading | null {
  const m = /^((?:19|20|21)\d{2})(\d{2})(\d{2})(?:(\d{2})(\d{2})(\d{2})(?:\.?(\d{3}|\d{6}))?)?$/.exec(t)
  if (!m) return null
  try {
    return place('compact', m[4] ? 'Digits, YYYYMMDDhhmmss' : 'Digits, YYYYMMDD', civil(+m[1], +m[2], +m[3], +(m[4] ?? 0), +(m[5] ?? 0), +(m[6] ?? 0), m[7]), undefined, set)
  } catch (e) {
    if (e instanceof StampError) return null
    throw e
  }
}

/** Every sensible way to read the input, the likeliest first. Throws a StampError that says what is wrong. */
export function read(input: string, set: Setting): Reading[] {
  const t = unwrap(input)
  if (!t) throw new StampError('Type a timestamp or a date.')
  const words = fromWords(t, set)
  if (words) return [words]
  const id = fromId(t)
  if (id && !/^\d+$/.test(t)) return [id]

  const hex = /^0x([\da-f]{1,16})$/i.exec(t)
  const digits = hex ? String(BigInt(t)) : /^[+-]?\d[\d_, ]*(\.\d+)?[nl]?$/i.test(t) && !/^\d{1,4}, ?\d{4}$/.test(t) ? t.replace(/[_, nl]/gi, '') : null
  if (digits !== null) {
    const v = Number(digits)
    const all = UNITS.map((u) => ({ id: u.id, name: hex ? `${u.name}, in hex` : u.name, ns: fromUnit(u, digits), u })).filter((r) => inRange(r.ns))
    const out: Reading[] = []
    const spelled = fromDigits(digits, set)
    if (spelled) out.push(spelled)
    const near = (r: (typeof all)[number]) => v >= r.u.likely[0] && v <= r.u.likely[1]
    out.push(...all.filter(near))
    if (!out.length) {
      const size = Math.abs(v)
      const u = size < 1e11 ? 's' : size < 1e14 ? 'ms' : size < 1e17 ? 'us' : 'ns'
      const r = all.find((x) => x.id === u) ?? all.find((x) => x.id === 'ns')
      if (!r) throw new StampError('This number is too large to be a moment in any format this page knows.')
      out.push(r)
    }
    if (/^\d{17,19}$/.test(digits)) for (const [fid, name, epoch] of SNOWFLAKES) {
      const ns = flake(digits, epoch)
      if (toMs(ns) < set.now + 864e5) out.push({ id: fid, name, ns })
    }
    // Then the other formats that give a year someone could mean.
    out.push(...all.filter((r) => !near(r) && !out.includes(r) && year(r.ns) >= 1980 && year(r.ns) <= 2060))
    return out.map(({ id, name, ns, note, assumed }) => ({ id, name, ns, note: note ?? (id === 'excel' && v < 61 ? 'Excel wrongly counts 29 February 1900, so its first 60 days are one day off.' : undefined), assumed }))
  }

  const text = fromText(t, set)
  if (text) {
    if (!inRange(text[0].ns)) throw new StampError('This date is outside the range computers can work with.')
    return text
  }
  if (/^\d{1,2}:\d{2}/.test(t)) throw new StampError('This is a time without a date. Add one, for example 2026-01-01 05:30.')
  throw new StampError('This is not a format this page knows. Try a number such as 1767225600, or a date such as 2026-01-01 05:30.')
}

/** Reads the input as one chosen format, however unlikely. */
export function readAs(input: string, id: string, set: Setting): Reading {
  const digits = unwrap(input).replace(/[_, nl]/gi, '')
  const u = unitById(id)
  const f = SNOWFLAKES.find((x) => x[0] === id)
  if (u && /^[+-]?\d+(\.\d+)?$/.test(digits)) {
    const ns = fromUnit(u, digits)
    if (!inRange(ns)) throw new StampError(`Read as ${u.name}, this number is outside the range computers can work with.`)
    return { id, name: u.name, ns, note: id === 'filetime' && digits === '9223372036854775807' ? 'In Active Directory, this value of accountExpires means the account never expires.' : undefined }
  }
  if (f && /^\d{1,19}$/.test(digits)) return { id, name: f[1], ns: flake(digits, f[2]) }
  const all = read(input, set)
  return all.find((r) => r.id === id) ?? all[0]
}

/* Writing */

export interface Parts { y: number; mo: number; d: number; h: number; mi: number; s: number; ns: number; wd: number; off: number }
export function parts(ns: bigint, zone: string): Parts {
  const off = offsetAt(toMs(ns), zone)
  const wall = ns + BigInt(off) * S
  const t = new Date(toMs(wall))
  return { y: t.getUTCFullYear(), mo: t.getUTCMonth() + 1, d: t.getUTCDate(), h: t.getUTCHours(), mi: t.getUTCMinutes(), s: t.getUTCSeconds(), ns: Number(mod(wall, S)), wd: t.getUTCDay(), off }
}
const yearText = (y: number) => (y >= 0 && y <= 9999 ? pad(y, 4) : `${y < 0 ? '-' : '+'}${pad(Math.abs(y), 6)}`)
export const dateText = (p: Parts) => `${yearText(p.y)}-${pad(p.mo)}-${pad(p.d)}`
export const timeText = (p: Parts) => `${pad(p.h)}:${pad(p.mi)}:${pad(p.s)}`
export function offsetText(off: number, colon = true) {
  const a = Math.abs(off)
  const s = a % 60
  return `${off < 0 ? '-' : '+'}${pad(Math.floor(a / 3600))}${colon ? ':' : ''}${pad(Math.floor((a % 3600) / 60))}${s ? `${colon ? ':' : ''}${pad(s)}` : ''}`
}
/** Milliseconds, microseconds or nanoseconds, only as many digits as there are. */
const fraction = (ns: number) => (ns ? `.${pad(ns, 9).replace(/(?:000){1,2}$/, '')}` : '')

export function human(ns: bigint, zone: string): { date: string; time: string } {
  const p = parts(ns, zone)
  const y = p.y > 0 ? String(p.y) : `${1 - p.y} BC`
  return { date: `${DAYS[p.wd]}, ${p.d} ${MONTHS[p.mo - 1]} ${y}`, time: `${timeText(p)}${fraction(p.ns)}` }
}

export function isoWeek(wall: bigint): [number, number, number] {
  const wd = (new Date(toMs(wall)).getUTCDay() + 6) % 7
  const thursday = wall + BigInt(3 - wd) * DAY
  const y = year(thursday)
  return [y, Number((thursday - civil(y)) / DAY / 7n) + 1, wd + 1]
}

export interface Row { id: string; name: string; value: string; note?: string }
export interface Group { id: string; name: string; rows: Row[] }

export function write(ns: bigint, zone: string): Group[] {
  const u = parts(ns, 'UTC')
  const z = parts(ns, zone)
  const wall = ns + BigInt(z.off) * S
  const num = (id: string): Row => {
    const x = unitById(id)!
    return { id, name: x.name, value: toUnit(x, ns), note: x.used }
  }
  const isoUtc = `${dateText(u)}T${timeText(u)}${fraction(u.ns)}Z`
  const isoZone = `${dateText(z)}T${timeText(z)}${fraction(z.ns)}${offsetText(z.off)}`
  const [d3, m3] = [DAYS[u.wd].slice(0, 3), MONTHS[u.mo - 1].slice(0, 3)]
  const [zd3, zm3] = [DAYS[z.wd].slice(0, 3), MONTHS[z.mo - 1].slice(0, 3)]
  const [wy, ww, wd] = isoWeek(wall)
  const seconds = floorDiv(ns, S)
  const h12 = `${pad(z.h % 12 || 12)}.${pad(z.mi)}.${pad(z.s)}.${pad(Math.floor(z.ns / 1e3), 6)} ${z.h < 12 ? 'AM' : 'PM'}`
  const here = zone === 'UTC' ? 'UTC' : 'Your chosen time zone'
  return [
    { id: 'unix', name: 'Unix time', rows: [num('s'), num('ms'), num('us'), num('ns')] },
    {
      id: 'text', name: 'Dates for code and the web', rows: [
        { id: 'iso', name: 'ISO 8601 in UTC', value: isoUtc, note: 'JSON, RFC 3339, toISOString()' },
        ...(zone === 'UTC' ? [] : [{ id: 'isoz', name: 'ISO 8601 with offset', value: isoZone, note: 'RFC 3339, Python isoformat()' }]),
        { id: 'rfc2822', name: 'Email date', value: `${zd3}, ${pad(z.d)} ${zm3} ${pad(z.y, 4)} ${timeText(z)} ${offsetText(z.off, false).slice(0, 5)}`, note: 'RFC 2822, RFC 5322, RSS' },
        { id: 'http', name: 'HTTP date', value: `${d3}, ${pad(u.d)} ${m3} ${pad(u.y, 4)} ${timeText(u)} GMT`, note: 'Last-Modified, Expires' },
        { id: 'week', name: 'ISO week date', value: `${yearText(wy)}-W${pad(ww)}-${wd}`, note: here },
        { id: 'ordinal', name: 'Day of the year', value: `${yearText(z.y)}-${pad(Number((wall - civil(z.y)) / DAY) + 1, 3)}`, note: here },
      ],
    },
    {
      id: 'sql', name: 'SQL databases', rows: [
        { id: 'sql', name: 'DATETIME in UTC', value: `${dateText(u)} ${timeText(u)}${fraction(u.ns).slice(0, 7)}`, note: 'MySQL, PostgreSQL, SQLite' },
        ...(zone === 'UTC' ? [] : [{ id: 'sqlz', name: 'DATETIME, local', value: `${dateText(z)} ${timeText(z)}${fraction(z.ns).slice(0, 7)}`, note: here }]),
        { id: 'timestamptz', name: 'TIMESTAMPTZ', value: `${dateText(z)} ${timeText(z)}${fraction(z.ns).slice(0, 7)}${offsetText(z.off).replace(/:00$/, '')}`, note: 'PostgreSQL' },
        { id: 'datetimeoffset', name: 'DATETIMEOFFSET', value: `${dateText(z)} ${timeText(z)}.${pad(Math.floor(z.ns / 100), 7)} ${offsetText(z.off).slice(0, 6)}`, note: 'SQL Server' },
        { id: 'oracle', name: 'Oracle TIMESTAMP', value: `${pad(z.d)}-${zm3.toUpperCase()}-${pad(((z.y % 100) + 100) % 100)} ${h12}`, note: 'Default display format' },
        { id: 'compact', name: 'Digits only', value: `${dateText(z)}${timeText(z)}`.replace(/[-:]/g, ''), note: 'YYYYMMDDhhmmss' },
      ],
    },
    { id: 'systems', name: 'Systems and apps', rows: ['filetime', 'ticks', 'webkit', 'excel', 'cocoa', 'days', 'jd', 'mjd', 'gps', 'ntp', 'hfs', 'excel1904', 'sasdt'].map(num).concat(
      { id: 'hex', name: 'Unix seconds in hex', value: seconds < 0n ? `-0x${(-seconds).toString(16)}` : `0x${seconds.toString(16)}`, note: 'File headers, memory dumps' },
      ...(seconds >= 0n && seconds < 2n ** 32n ? [{ id: 'objectid', name: 'Smallest ObjectId', value: `${seconds.toString(16).padStart(8, '0')}${'0'.repeat(16)}`, note: 'MongoDB queries by date' }] : []),
      ...(toMs(ns) >= 1_420_070_400_000 ? [{ id: 'discord', name: 'Smallest Discord ID', value: String((BigInt(toMs(ns)) - SNOWFLAKES[0][2]) << 22n), note: 'Search from a date' }] : []),
    ) },
  ]
}

/** The largest second a signed 32-bit number can hold: 03:14:07 UTC on 19 January 2038. */
export const LAST_32 = 2_147_483_647

/** The styles Discord knows, with what each one shows. */
export function discord(ns: bigint, zone: string, now: number, relative: (ms: number, now: number) => string): Row[] {
  const s = floorDiv(ns, S)
  const p = parts(ns, zone)
  const long = `${p.d} ${MONTHS[p.mo - 1]} ${p.y}`
  const hm = `${pad(p.h)}:${pad(p.mi)}`
  return [
    ['R', 'Relative', relative(toMs(ns), now)], ['t', 'Short time', hm], ['T', 'Long time', timeText(p)], ['d', 'Short date', `${pad(p.d)}/${pad(p.mo)}/${p.y}`],
    ['D', 'Long date', long], ['f', 'Date and time', `${long} ${hm}`], ['F', 'With weekday', `${DAYS[p.wd]}, ${long} ${hm}`],
  ].map(([k, name, note]) => ({ id: k, name, value: `<t:${s}:${k}>`, note }))
}
