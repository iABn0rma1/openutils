import { useMemo } from 'react'
import { left } from '../jwt/Pass'
import type { Cron } from './cron'
import { dayShare, week } from './week'

/** Seven days of sky, with a light at every run. */
export function Sky({ cron, zone, now, next }: { cron: Cron; zone: string; now: number; next?: number }) {
  const minute = Math.floor(now / 60_000)
  const w = useMemo(() => week(cron, zone, minute * 60_000), [cron, zone, minute])
  const share = dayShare(now, zone)
  const many = w.minutes.length > 4
  // Hours that follow each other become one band when there are too many runs to draw apart.
  const bands = w.hours.reduce<[number, number][]>((out, h) => (out.at(-1)?.[1] === h ? out.at(-1)![1]++ : out.push([h, h + 1]), out), [])
  return (
    <div>
      <div className="mb-5 flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1">
        <p>{next ? <><span className="mr-3 text-soft">Next run in</span><strong className="font-mono text-4xl tracking-tight tabular-nums sm:text-5xl">{left(next - now)}</strong></> : <strong className="text-2xl">No runs ahead</strong>}</p>
        <p className="text-soft">{w.perDay.toLocaleString('en-US')} {w.perDay === 1 ? 'run' : 'runs'} on each day it runs</p>
      </div>
      <div role="img" aria-label={`The next seven days. It runs on ${w.days.filter((d) => d.runs).map((d) => d.label).join(', ') || 'none of them'}.`} className="space-y-1.5">
        {w.days.map((d, i) => (
          <div key={d.date} className="grid grid-cols-[4rem_1fr] items-center gap-3 text-sm font-semibold">
            <span className={d.runs ? '' : 'text-soft'}>{d.label}</span>
            <div className="sky relative h-9 rounded-md">
              {!d.runs && <div className="absolute inset-0 rounded-md bg-[#0b0f30]/70" />}
              {d.runs && (many
                ? bands.map(([a, b]) => <span key={a} className="run-many rounded-full" style={{ left: `${(a / 24) * 100}%`, width: `${((b - a) / 24) * 100}%` }} />)
                : w.hours.flatMap((h) => w.minutes.map((m) => <span key={`${h}:${m}`} className={`run ${i === 0 && (h * 60 + m) / 1440 < share ? 'gone' : ''}`} style={{ left: `${((h * 60 + m) / 1440) * 100}%` }} />)))}
              {i === 0 && <span className="absolute inset-y-0 w-0.5 bg-white" style={{ left: `${share * 100}%`, boxShadow: '0 0 0 1px #0b0f30' }} />}
            </div>
          </div>
        ))}
        <div className="grid grid-cols-[4rem_1fr] gap-3 text-sm text-soft"><span /><p className="relative h-5">{[0, 6, 12, 18, 24].map((h) => <span key={h} className="absolute" style={{ left: `${(h / 24) * 100}%`, translate: h === 24 ? '-100%' : h ? '-50%' : undefined }}>{String(h).padStart(2, '0')}:00</span>)}</p></div>
      </div>
    </div>
  )
}
