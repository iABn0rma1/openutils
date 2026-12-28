import { dateText, floorDiv, offsetText, parts, timeText } from './stamp'

export interface Sample { id: string; name: string; kind: 'sql' | 'code'; now: string; toDate: string; toUnix: string; note?: string }

/** Working code for the moment on screen, both ways round. Unix seconds, UTC. */
export function samples(ns: bigint): Sample[] {
  const n = floorDiv(ns, 1_000_000_000n)
  const p = parts(ns, 'UTC')
  const day = dateText(p)
  const dt = `${day} ${timeText(p)}`
  const iso = `${day}T${timeText(p)}Z`
  const nums = `${p.y}, ${p.mo}, ${p.d}, ${p.h}, ${p.mi}, ${p.s}`
  const days = floorDiv(n, 86_400n)
  const rest = n - days * 86_400n
  return [
    { id: 'postgresql', name: 'PostgreSQL', kind: 'sql', now: 'SELECT extract(epoch FROM now())::bigint;', toDate: `SELECT to_timestamp(${n});`, toUnix: `SELECT extract(epoch FROM timestamptz '${dt}+00')::bigint;`, note: 'to_timestamp returns a timestamptz, shown in your session time zone. For milliseconds, divide by 1000.0.' },
    { id: 'mysql', name: 'MySQL and MariaDB', kind: 'sql', now: 'SELECT UNIX_TIMESTAMP();', toDate: `SET time_zone = '+00:00';\nSELECT FROM_UNIXTIME(${n});`, toUnix: `SET time_zone = '+00:00';\nSELECT UNIX_TIMESTAMP('${dt}');`, note: 'Both functions use the session time zone, which is why it is set first. A TIMESTAMP column stops at 2038-01-19. DATETIME does not.' },
    { id: 'sqlserver', name: 'SQL Server', kind: 'sql', now: "SELECT DATEDIFF_BIG(SECOND, '1970-01-01', SYSUTCDATETIME());", toDate: `SELECT DATEADD(SECOND, ${rest}, DATEADD(DAY, ${days}, CAST('1970-01-01' AS datetime2)));`, toUnix: `SELECT DATEDIFF_BIG(SECOND, '1970-01-01', CAST('${day}T${timeText(p)}' AS datetime2));`, note: 'DATEADD takes a 32-bit number, so days and seconds are added separately. That way it also works after 2038.' },
    { id: 'sqlite', name: 'SQLite', kind: 'sql', now: "SELECT strftime('%s', 'now');", toDate: `SELECT datetime(${n}, 'unixepoch');`, toUnix: `SELECT CAST(strftime('%s', '${dt}') AS INTEGER);`, note: "The result is in UTC. Add 'localtime' as another argument for the computer's own time zone." },
    { id: 'oracle', name: 'Oracle', kind: 'sql', now: "SELECT ROUND((CAST(SYS_EXTRACT_UTC(SYSTIMESTAMP) AS DATE) - DATE '1970-01-01') * 86400) FROM dual;", toDate: `SELECT TIMESTAMP '1970-01-01 00:00:00' + NUMTODSINTERVAL(${n}, 'SECOND') FROM dual;`, toUnix: `SELECT ROUND((TO_DATE('${dt}', 'YYYY-MM-DD HH24:MI:SS') - DATE '1970-01-01') * 86400) FROM dual;`, note: 'Oracle has no built-in Unix time function, so the seconds are counted from 1970.' },
    { id: 'bigquery', name: 'BigQuery', kind: 'sql', now: 'SELECT UNIX_SECONDS(CURRENT_TIMESTAMP());', toDate: `SELECT TIMESTAMP_SECONDS(${n});`, toUnix: `SELECT UNIX_SECONDS(TIMESTAMP '${dt}+00');`, note: 'Use TIMESTAMP_MILLIS or TIMESTAMP_MICROS for longer numbers.' },
    { id: 'snowflake', name: 'Snowflake', kind: 'sql', now: 'SELECT DATE_PART(EPOCH_SECOND, CURRENT_TIMESTAMP());', toDate: `SELECT TO_TIMESTAMP_NTZ(${n});`, toUnix: `SELECT DATE_PART(EPOCH_SECOND, '${dt}'::TIMESTAMP_NTZ);` },
    { id: 'javascript', name: 'JavaScript', kind: 'code', now: 'Math.floor(Date.now() / 1000)', toDate: `new Date(${n} * 1000).toISOString()`, toUnix: `Date.parse('${iso}') / 1000`, note: 'JavaScript counts milliseconds. Forgetting the * 1000 gives a date in January 1970.' },
    { id: 'python', name: 'Python', kind: 'code', now: 'import time\n\nint(time.time())', toDate: `from datetime import datetime, timezone\n\ndatetime.fromtimestamp(${n}, tz=timezone.utc)`, toUnix: `from datetime import datetime, timezone\n\nint(datetime(${nums}, tzinfo=timezone.utc).timestamp())`, note: 'Without tz, fromtimestamp gives local time with no time zone attached. In pandas, use pd.to_datetime(values, unit="s", utc=True).' },
    { id: 'java', name: 'Java and Kotlin', kind: 'code', now: 'Instant.now().getEpochSecond()', toDate: `Instant.ofEpochSecond(${n}L)`, toUnix: `Instant.parse("${iso}").getEpochSecond()`, note: 'Instant is in java.time. Use ofEpochMilli for milliseconds.' },
    { id: 'csharp', name: 'C#', kind: 'code', now: 'DateTimeOffset.UtcNow.ToUnixTimeSeconds()', toDate: `DateTimeOffset.FromUnixTimeSeconds(${n})`, toUnix: `DateTimeOffset.Parse("${iso}").ToUnixTimeSeconds()`, note: 'For .NET ticks, use new DateTime(ticks, DateTimeKind.Utc).' },
    { id: 'php', name: 'PHP', kind: 'code', now: 'time()', toDate: `gmdate('Y-m-d H:i:s', ${n})`, toUnix: `strtotime('${dt} UTC')`, note: 'date() uses the server time zone. gmdate() always uses UTC.' },
    { id: 'go', name: 'Go', kind: 'code', now: 'time.Now().Unix()', toDate: `time.Unix(${n}, 0).UTC()`, toUnix: `time.Date(${nums}, 0, time.UTC).Unix()`, note: 'Use time.UnixMilli for milliseconds.' },
    { id: 'ruby', name: 'Ruby', kind: 'code', now: 'Time.now.to_i', toDate: `Time.at(${n}).utc`, toUnix: `Time.utc(${nums}).to_i` },
    { id: 'rust', name: 'Rust', kind: 'code', now: 'chrono::Utc::now().timestamp()', toDate: `chrono::DateTime::from_timestamp(${n}, 0)`, toUnix: `chrono::DateTime::parse_from_rfc3339("${iso}")?.timestamp()`, note: 'Uses the chrono crate.' },
    { id: 'swift', name: 'Swift', kind: 'code', now: 'Int(Date().timeIntervalSince1970)', toDate: `Date(timeIntervalSince1970: ${n})`, toUnix: `ISO8601DateFormatter().date(from: "${iso}")!.timeIntervalSince1970`, note: 'timeIntervalSinceReferenceDate counts from 2001 instead: that is Cocoa time.' },
    { id: 'shell', name: 'Linux and macOS shell', kind: 'code', now: 'date +%s', toDate: `date -u -d @${n}    # Linux\ndate -u -r ${n}     # macOS`, toUnix: `date -u -d '${dt}' +%s                          # Linux\ndate -u -j -f '%Y-%m-%d %H:%M:%S' '${dt}' +%s   # macOS` },
    { id: 'powershell', name: 'PowerShell', kind: 'code', now: '[DateTimeOffset]::UtcNow.ToUnixTimeSeconds()', toDate: `[DateTimeOffset]::FromUnixTimeSeconds(${n})`, toUnix: `[DateTimeOffset]::Parse('${iso}').ToUnixTimeSeconds()`, note: 'For Active Directory values, use [DateTime]::FromFileTimeUtc(number).' },
  ]
}

/** A spreadsheet of results for a pasted list. */
export const csv = (rows: string[][]) => rows.map((r) => r.map((c) => (/[",\n]/.test(c) ? `"${c.replaceAll('"', '""')}"` : c)).join(',')).join('\r\n')
export const localLabel = (off: number) => (off ? `UTC${offsetText(off)}` : 'UTC')
