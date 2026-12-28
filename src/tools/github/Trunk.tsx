import { useMemo, useRef, useState } from 'react'
import { plural, type Report } from './report'
import { OTHER } from './report'
import { grow, SIZE, type Dot } from './rings'

const month = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })

/** A tree trunk cut across: a ring for each year, a dot for each repository. */
export function Trunk({ login, report, only, waiting }: { login: string; report: Report; only: string; waiting: boolean }) {
  const { rings, dots } = useMemo(() => grow(login, report.years), [login, report])
  const [near, setNear] = useState<Dot | null>(null)
  const svg = useRef<SVGSVGElement>(null)
  const named = new Map(report.languages.map((l) => [l.name, l.color]))
  const group = (d: Dot) => (d.repo.language && named.has(d.repo.language) ? d.repo.language : d.repo.language ? 'Other' : '')
  const every = Math.ceil(rings.length / 6)

  // The pointer only has to be nearest to a dot, not on it.
  const find = (e: { clientX: number; clientY: number }) => {
    const box = svg.current!.getBoundingClientRect()
    const x = ((e.clientX - box.left) / box.width) * SIZE
    const y = ((e.clientY - box.top) / box.height) * SIZE
    let best: Dot | null = null
    let least = 26
    for (const d of dots) {
      const far = Math.max(0, Math.hypot(d.x - x, d.y - y) - d.r)
      if (far < least && (!only || group(d) === only)) [best, least] = [d, far]
    }
    return best
  }
  const last = rings.length - 1
  return (
    <div className="relative mx-auto w-full max-w-[44rem]">
      <svg key={login} ref={svg} viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" data-waiting={waiting || undefined}
        aria-label={`Tree rings from ${rings[0].year} to ${rings[last].year}, with ${plural(dots.length, 'repository', 'repositories')}. The table further down has the same numbers.`}
        className="trunk block w-full" style={{ cursor: near?.repo.html_url ? 'pointer' : undefined }}
        onPointerMove={(e) => setNear(find(e))} onPointerDown={(e) => setNear(find(e))} onPointerLeave={() => setNear(null)}
        onClick={(e) => { const d = find(e); if (d?.repo.html_url && e.detail) window.open(d.repo.html_url, '_blank', 'noopener') }}>
        {[...rings].reverse().map((r, k) => {
          const i = last - k
          return (
            <g key={r.year} className="ring" style={{ '--i': i } as React.CSSProperties}>
              <path d={r.outer} fill={i % 2 ? '#3a281b' : '#452f1f'} stroke={i === last ? '#8a6242' : '#6d4d35'} strokeWidth={i === last ? 5 : 1.4} />
              {r.grain.map((g, n) => <path key={n} d={g} fill="none" stroke="#5b402b" strokeWidth="0.7" />)}
            </g>
          )
        })}
        <circle cx={SIZE / 2} cy={SIZE / 2} r="5" fill="#8a6242" />
        {dots.map((d) => {
          const g = group(d)
          return <circle key={d.repo.id} className="dot" cx={d.x} cy={d.y} r={near === d ? d.r + 3 : d.r} fill={named.get(g) ?? OTHER} stroke={near === d ? '#fff' : '#2a1c12'} strokeWidth="1.5" opacity={only && g !== only ? 0.12 : 1} style={{ '--i': d.year - rings[0].year } as React.CSSProperties} />
        })}
        {rings.map((r, i) => (i === last || ((last - i) % every === 0 && last - i >= every)) && (
          <text key={r.year} x={r.label.x} y={r.label.y + 4} textAnchor="middle" fontSize="13" fontWeight="700" fill="#fbf3ea" stroke="#2a1c12" strokeWidth="4" paintOrder="stroke">{r.year}</text>
        ))}
      </svg>
      {near && (
        <div className="pointer-events-none absolute z-10 w-60 rounded-lg border border-line bg-panel p-3 text-sm shadow-2xl" style={{ left: `${Math.min(68, Math.max(2, (near.x / SIZE) * 100 - 17))}%`, ...(near.y > SIZE / 2 ? { bottom: `${100 - ((near.y - near.r - 12) / SIZE) * 100}%` } : { top: `${((near.y + near.r + 12) / SIZE) * 100}%` }) }}>
          <p className="font-bold break-words">{near.repo.name}</p>
          <p className="mt-0.5 text-soft">{plural(near.repo.stargazers_count, 'star')}{near.repo.language && `, ${near.repo.language}`}</p>
          <p className="text-soft">Created {month(near.repo.created_at)}</p>
        </div>
      )}
    </div>
  )
}
