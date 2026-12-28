import type { ReactNode } from 'react'
import { UNITS } from './stamp'

/** One moment, 1 January 2026 at midnight UTC, in every number format. Tests check each value. */
export const SAME: Record<string, string> = {
  s: '1767225600', ms: '1767225600000', us: '1767225600000000', ns: '1767225600000000000', filetime: '134116992000000000', ticks: '639028224000000000', webkit: '13411699200000000', excel: '46023', mjd: '61041', jd: '2461041.5',
  days: '20454', cocoa: '788918400', gps: '1451260818', sasdt: '2082844800', hfs: '3850070400', ntp: '3976214400', pg: '820540800000000', excel1904: '44561', cocoans: '788918400000000000', sasd: '24107',
}

export function Docs() {
  return (
    <>
      <h2>From a timestamp to a human readable date</h2>
      <p>Paste the number at the top. The decoder works out its unit and writes the date in plain words, in your time zone and in UTC. Paste a date instead and it goes the other way.</p>
      <h2>What is a Unix timestamp?</h2>
      <p>A Unix timestamp is the number of seconds since midnight UTC on 1 January 1970, a moment known as the Unix epoch. It is also called epoch time or POSIX time. It is the same number everywhere on Earth, because it has no time zone. A time zone only matters when you turn it into a date.</p>
      <h2>Seconds, milliseconds, microseconds or nanoseconds?</h2>
      <p>Count the digits. For any date from 2001 to 2286:</p>
      <ul>
        <li><strong>10 digits</strong> are seconds: <code>1767225600</code></li>
        <li><strong>13 digits</strong> are milliseconds: <code>1767225600000</code></li>
        <li><strong>16 digits</strong> are microseconds: <code>1767225600000000</code></li>
        <li><strong>19 digits</strong> are nanoseconds: <code>1767225600000000000</code></li>
      </ul>
      <p>If your date comes out in January 1970, milliseconds were expected and you gave seconds. If it comes out tens of thousands of years from now, it is the other way round.</p>
      <h2>Every number format this page reads</h2>
      <p>Each line is the same moment: 1 January 2026, 00:00 UTC.</p>
      <div className="overflow-x-auto">
        <table>
          <thead><tr><th>Format</th><th>Where you meet it</th><th>Value</th></tr></thead>
          <tbody>{UNITS.map((u) => <tr key={u.id}><td>{u.name}</td><td>{u.used}</td><td><code>{SAME[u.id]}</code></td></tr>)}</tbody>
        </table>
      </div>
      <p>It also reads ISO 8601, RFC 3339, RFC 2822 and HTTP dates, SQL dates, Oracle dates, server log dates, JavaScript date strings, hex, and the time inside a UUID, ULID, MongoDB ObjectId or Discord ID.</p>
      <h2>Why some numbers have several answers</h2>
      <p>A number does not say what it counts. <code>788918400</code> is a day in 1995 as Unix time and a day in 2026 in an iPhone app. The page picks the likeliest and lists the others, so you can choose the one that makes sense.</p>
      <h2>What happens in 2038?</h2>
      <p>Systems that store Unix time as a signed 32-bit number run out at 03:14:07 UTC on 19 January 2038, which is <code>2147483647</code>. One second later they jump back to 1901. Store it in 64 bits and the problem goes away.</p>
      <h2>Does it count leap seconds?</h2>
      <p>No. Unix time treats every day as exactly 86,400 seconds. GPS time does count them, so it is 18 seconds ahead of UTC. This page takes that into account.</p>
    </>
  )
}

/** Guides for the pages that are about one job. */
export const GUIDES: Record<string, ReactNode> = {
  '/current-unix-timestamp': (
    <>
      <h2>What is the current Unix timestamp?</h2>
      <p>It is the number at the top of this page: how many seconds have passed since 1 January 1970, 00:00 UTC. It goes up by one every second and comes from your own computer's clock, so it is as exact as that clock.</p>
      <h2>How to get the current timestamp in code</h2>
      <ul>
        <li>JavaScript: <code>Math.floor(Date.now() / 1000)</code></li>
        <li>Python: <code>int(time.time())</code></li>
        <li>PHP: <code>time()</code></li>
        <li>Java: <code>Instant.now().getEpochSecond()</code></li>
        <li>Linux and macOS: <code>date +%s</code></li>
        <li>MySQL: <code>SELECT UNIX_TIMESTAMP();</code></li>
        <li>PostgreSQL: <code>SELECT extract(epoch FROM now())::bigint;</code></li>
      </ul>
      <p>The code section above has eleven more languages and databases.</p>
      <h2>Is it the same in every country?</h2>
      <p>Yes. At any moment, the Unix timestamp is the same in Delhi, London and New York. Only the clocks on the wall differ.</p>
      <h2>Useful lengths of time in seconds</h2>
      <ul>
        <li>One hour: <code>3600</code></li>
        <li>One day: <code>86400</code></li>
        <li>One week: <code>604800</code></li>
        <li>30 days: <code>2592000</code></li>
      </ul>
      <p>Add one of these to the current timestamp to set an expiry. For "the same time tomorrow", use a date library instead: when clocks change, a day can be 23 or 25 hours long.</p>
    </>
  ),
  '/date-to-unix-timestamp': (
    <>
      <h2>How to convert a date to a Unix timestamp</h2>
      <p>This is the epoch converter running backwards: a date goes in, a number comes out.</p>
      <ul>
        <li>Type or paste the date, or pick it from the calendar.</li>
        <li>Choose the time zone the date is in.</li>
        <li>Copy the seconds or the milliseconds.</li>
      </ul>
      <p>You can write the date almost any way: <code>2026-01-01 09:00</code>, <code>1 January 2026 9am</code>, <code>January 1, 2026, 9:00 AM</code> or <code>Thu, 01 Jan 2026 09:00:00 +0530</code>.</p>
      <h2>Why the time zone changes the answer</h2>
      <p>Nine in the morning comes to Delhi hours before it comes to London, so the same date gives two different timestamps. <code>2026-01-01 09:00</code> is <code>1767238200</code> in Delhi and <code>1767258000</code> in London. If a timestamp is wrong by a whole number of hours, or by five and a half, look at the time zone first.</p>
      <h2>01/02/2026: January or February?</h2>
      <p>In the United States it is 2 January. In most other countries it is 1 February. The page shows both and says which one it used. Writing the year first, as in <code>2026-02-01</code>, avoids the question.</p>
      <h2>Times that happen twice, or never</h2>
      <p>When clocks go back, an hour repeats. When they go forward, an hour is skipped. In New York, 02:30 on 8 March 2026 does not exist. The page tells you when your time is one of these.</p>
    </>
  ),
  '/iso-8601-converter': (
    <>
      <h2>What an ISO 8601 date looks like</h2>
      <p><code>2026-01-01T09:00:00+05:30</code> has four parts: the date with the year first, a <code>T</code>, the time on a 24-hour clock, and how far that clock is from UTC. A <code>Z</code> at the end means UTC itself.</p>
      <h2>All of these are ISO 8601</h2>
      <ul>
        <li><code>2026-01-01</code> is a date.</li>
        <li><code>2026-01-01T03:30:00Z</code> is a time in UTC.</li>
        <li><code>2026-01-01T03:30:00.123Z</code> has milliseconds.</li>
        <li><code>20260101T033000Z</code> is the short form.</li>
        <li><code>2026-W01-4</code> is Thursday of week 1.</li>
        <li><code>2026-001</code> is the first day of the year.</li>
      </ul>
      <h2>ISO 8601 or RFC 3339?</h2>
      <p>RFC 3339 is a stricter version for the internet. It always wants a full date, a full time and an offset, and it leaves out week dates. A string such as <code>2026-01-01T03:30:00Z</code> follows both, so it is the safe choice for an API.</p>
      <h2>A trap in JavaScript</h2>
      <p><code>new Date('2026-01-01')</code> is read as UTC, but <code>new Date('2026-01-01T00:00')</code> is read as local time. Always write the offset or the <code>Z</code>.</p>
      <h2>Why the week year can differ</h2>
      <p>Week 1 is the week with the first Thursday of the year. So 1 January 2027 belongs to week 53 of 2026. Do not mix the week number with the ordinary year.</p>
    </>
  ),
  '/sql-timestamp-converter': (
    <>
      <h2>Unix timestamp to datetime in SQL</h2>
      <ul>
        <li>MySQL and MariaDB: <code>FROM_UNIXTIME(1767225600)</code></li>
        <li>PostgreSQL: <code>to_timestamp(1767225600)</code></li>
        <li>SQLite: <code>datetime(1767225600, 'unixepoch')</code></li>
        <li>SQL Server: <code>DATEADD(SECOND, 1767225600, '1970-01-01')</code></li>
        <li>BigQuery: <code>TIMESTAMP_SECONDS(1767225600)</code></li>
        <li>Snowflake: <code>TO_TIMESTAMP_NTZ(1767225600)</code></li>
      </ul>
      <p>Type your own value above and the code section writes the query for it, in both directions.</p>
      <h2>TIMESTAMP vs DATETIME</h2>
      <ul>
        <li><strong>MySQL:</strong> <code>TIMESTAMP</code> is stored in UTC and shown in the session time zone, and it ends in 2038. <code>DATETIME</code> keeps what you wrote and runs to the year 9999.</li>
        <li><strong>PostgreSQL:</strong> <code>timestamptz</code> stores a moment. <code>timestamp</code> stores what a clock showed, with no time zone. For events, use <code>timestamptz</code>.</li>
        <li><strong>SQL Server:</strong> <code>datetime2</code> has no time zone and <code>datetimeoffset</code> does. The type called <code>timestamp</code> is not a time at all: it is a row version number.</li>
        <li><strong>SQLite:</strong> there is no date type. Dates are kept as text, as Unix seconds or as a Julian Day.</li>
      </ul>
      <h2>Why MySQL is off by a few hours</h2>
      <p><code>FROM_UNIXTIME</code> and <code>UNIX_TIMESTAMP</code> use the time zone of the connection. Run <code>SET time_zone = '+00:00'</code> first to work in UTC.</p>
      <h2>Arithmetic overflow in SQL Server</h2>
      <p><code>DATEADD</code> accepts a 32-bit number, so it fails for milliseconds and for dates after 2038. Add the days first and the remaining seconds after, as the code above does. For the way back, use <code>DATEDIFF_BIG</code>.</p>
    </>
  ),
  '/discord-timestamp-generator': (
    <>
      <h2>How to make a Discord timestamp</h2>
      <ul>
        <li>Pick the date and time of your event, in your own time zone.</li>
        <li>Choose a style and press Copy.</li>
        <li>Paste the tag into your message, for example <code>{'<t:1767225600:R>'}</code>, and send it.</li>
      </ul>
      <p>Discord shows everyone the right time for where they are. Nobody has to work out a time zone.</p>
      <h2>What the letters mean</h2>
      <ul>
        <li><code>R</code> counts: "in 2 hours", then "5 minutes ago". It keeps itself up to date.</li>
        <li><code>t</code> and <code>T</code> show the time, without and with seconds.</li>
        <li><code>d</code> and <code>D</code> show the date, in numbers and in words.</li>
        <li><code>f</code> and <code>F</code> show both. <code>F</code> adds the weekday.</li>
      </ul>
      <p>With no letter, Discord uses <code>f</code>.</p>
      <h2>A countdown that works well</h2>
      <p>Use two tags together: the full date for planning, and the relative one as a countdown. "Raid starts <code>{'<t:1767225600:F>'}</code>, <code>{'<t:1767225600:R>'}</code>."</p>
      <h2>Why my tag shows as plain text</h2>
      <p>The number must be in seconds, with 10 digits. A 13-digit number is milliseconds. Tags inside code blocks are never converted.</p>
    </>
  ),
  '/excel-date-converter': (
    <>
      <h2>Why Excel shows a number instead of a date</h2>
      <p>Excel keeps dates as a count of days, where day 1 is 1 January 1900. So <code>46023</code> is 1 January 2026. The part after the point is the time: <code>46023.5</code> is noon. To see it as a date in Excel, change the cell format to Date. Google Sheets works the same way.</p>
      <h2>Excel date to Unix timestamp, as a formula</h2>
      <ul>
        <li>Excel to Unix: <code>=(A1-25569)*86400</code></li>
        <li>Unix to Excel: <code>=A1/86400+25569</code></li>
        <li>From milliseconds: <code>=A1/86400000+25569</code></li>
      </ul>
      <p><code>25569</code> is the serial number of 1 January 1970, and <code>86400</code> is the number of seconds in a day. Excel has no time zones, so these formulas treat the cell as UTC. This page does the same.</p>
      <h2>Dates that are four years out</h2>
      <p>Some old Mac workbooks count from 1904. Their numbers are 1,462 lower. If your dates are four years and a day too early, choose "Excel for Mac 1904 date" under "Read as".</p>
      <h2>The leap day that never was</h2>
      <p>Excel believes 1900 was a leap year, to stay compatible with Lotus 1-2-3. Serial 60 is 29 February 1900, a day that did not exist. Only the dates before 1 March 1900 are affected.</p>
    </>
  ),
  '/windows-filetime-converter': (
    <>
      <h2>What is a Windows FILETIME?</h2>
      <p>It is the number of 100-nanosecond steps since 1 January 1601, in UTC. Today's values have 18 digits and start with 13. The same number is called an LDAP timestamp, an Active Directory timestamp or a Windows NT time.</p>
      <h2>Where you find it in Active Directory</h2>
      <ul>
        <li><code>lastLogon</code> is the last sign-in at one domain controller. It is not copied to the others.</li>
        <li><code>lastLogonTimestamp</code> is copied to all of them, but can be up to 14 days behind.</li>
        <li><code>pwdLastSet</code> is when the password was last changed. <code>0</code> means it must be changed at the next sign-in.</li>
        <li><code>accountExpires</code> is when the account ends. <code>0</code> and <code>9223372036854775807</code> both mean never.</li>
      </ul>
      <h2>Convert it in PowerShell</h2>
      <p>Run <code>[DateTime]::FromFileTimeUtc(134116992000000000)</code>. For the other direction, use <code>(Get-Date).ToFileTimeUtc()</code>. On a command line, <code>w32tm /ntte 134116992000000000</code> also works.</p>
      <h2>FILETIME to Unix time by hand</h2>
      <p>Divide by 10,000,000 to get seconds, then subtract 11,644,473,600. That is the number of seconds between 1601 and 1970.</p>
      <h2>Chrome uses the same starting point</h2>
      <p>Chrome's history and cookie databases also count from 1601, but in microseconds, so the numbers have 17 digits. Paste one and it is recognized.</p>
    </>
  ),
  '/dotnet-ticks-converter': (
    <>
      <h2>What are .NET ticks?</h2>
      <p>A tick is 100 nanoseconds. <code>DateTime.Ticks</code> counts them from midnight on 1 January of the year 1. Values for our time have 18 digits and start with 63 or 64.</p>
      <h2>Ticks to DateTime in C#</h2>
      <ul>
        <li>Ticks to a date: <code>new DateTime(639028224000000000L, DateTimeKind.Utc)</code></li>
        <li>A date to ticks: <code>DateTime.UtcNow.Ticks</code></li>
        <li>Ticks to Unix seconds: <code>(ticks - 621355968000000000L) / 10000000</code></li>
      </ul>
      <p><code>621355968000000000</code> is the tick count at the start of 1970. In code you can write <code>DateTime.UnixEpoch.Ticks</code>.</p>
      <h2>Ticks do not know their time zone</h2>
      <p>The number is the same for a UTC time and a local time that look alike. Whether it was <code>DateTime.Now</code> or <code>DateTime.UtcNow</code> is lost. This page reads ticks as UTC. If your result is out by your own offset, the ticks came from local time.</p>
      <h2>Ticks or FILETIME?</h2>
      <p>Both count in steps of 100 nanoseconds, but FILETIME starts in 1601. A value that starts with 13 is FILETIME, and one that starts with 63 or 64 is ticks. Reading one as the other puts you 1,600 years away.</p>
    </>
  ),
  '/uuid-timestamp-extractor': (
    <>
      <h2>Which IDs contain a time?</h2>
      <p>The decoder reads all of these, and tells you when an ID holds no time at all.</p>
      <ul>
        <li><strong>UUID versions 1, 6 and 7</strong> do. Version 7 starts with Unix milliseconds. Versions 1 and 6 count 100-nanosecond steps from 1582.</li>
        <li><strong>UUID version 4</strong> does not. It is random. The version is the first digit of the third group.</li>
        <li><strong>MongoDB ObjectId</strong> does: the first 8 characters are Unix seconds in hex.</li>
        <li><strong>ULID</strong> does: the first 10 characters are Unix milliseconds.</li>
        <li><strong>Snowflake IDs</strong> do, as used by Discord and X (Twitter). Each service counts from its own starting date.</li>
      </ul>
      <h2>When was this Discord or Twitter account made?</h2>
      <p>Paste the numeric ID and choose Discord ID or X / Twitter ID under "Read as". The date is when the account, message or post was created. Twitter only began using these IDs in November 2010, so older ones hold no time.</p>
      <h2>Find MongoDB documents by date without a date field</h2>
      <p>Enter the date and copy "Smallest ObjectId" from the list of systems. Then search for everything after it: <code>{'{ _id: { $gte: ObjectId("6955b9000000000000000000") } }'}</code>.</p>
      <h2>What this means for privacy</h2>
      <p>Anyone who sees such an ID can read when it was made. If that should stay secret, such as when a customer signed up, show a version 4 UUID in public addresses instead.</p>
    </>
  ),
}
