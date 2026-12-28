import type { CSSProperties } from 'react'
import { LAST_32 } from './stamp'

const YEARS = Array.from({ length: 69 }, (_, i) => 1970 + i)
const at = (s: number) => `${(Math.min(Math.max(s, 0), LAST_32) / LAST_32) * 100}%`

/** Unix time as a tape measure, from zero to the last second that fits in 32 bits. Drag it to choose a day. */
export function Tape({ seconds, now, says, onPick }: { seconds: number | null; now: number | null; says: string; onPick: (seconds: number) => void }) {
  const outside = seconds !== null && (seconds < 0 || seconds > LAST_32)
  return (
    <section aria-label="Unix time from 1970 to 2038" className="mt-4">
      <div className="tape">
        {YEARS.map((y) => (
          <span key={y} className={`tick ${y % 10 === 0 ? 'ten' : y % 5 === 0 ? 'five' : ''}`} style={{ left: at(Date.UTC(y, 0, 1) / 1000) }}>
            {y % 5 === 0 && <span>{y}</span>}
          </span>
        ))}
        {now !== null && <span className="tape-now" style={{ left: at(now / 1000) }}><span>Now</span></span>}
        {seconds !== null && <span className="tape-mark" data-outside={outside || undefined} style={{ left: at(seconds) } as CSSProperties} />}
        <input type="range" min={0} max={LAST_32} step={86400} value={Math.min(Math.max(seconds ?? 0, 0), LAST_32)} aria-label="Choose a day" aria-valuetext={says} onChange={(e) => onPick(Number(e.target.value))} />
      </div>
      <div className="mt-2 flex justify-between gap-6 text-sm" style={{ color: 'var(--stage-ink)' }}>
        <p>Zero is midnight UTC on 1 January 1970. Drag to choose a day.</p>
        <p className="text-right">{outside ? (seconds! < 0 ? 'Your moment is before the tape starts, so its number is negative.' : 'Your moment does not fit in 32 bits. Old systems will get it wrong.') : '19 January 2038: 32-bit clocks run out.'}</p>
      </div>
    </section>
  )
}
