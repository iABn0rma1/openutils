import type { CSSProperties, KeyboardEvent, PointerEvent } from 'react'
import { FAMILIES, PARTS, serviceName, type Cloud } from './catalog'
import { H, nameOf, W, type Diagram, type Item, type Line } from './model'
import { official } from './official'
import { labelSpot, pathLength, route, shorten, TEXT, toPath, type Point } from './route'

// Colours are written into the drawing itself, so the saved picture looks the same as the page.
export const PAPERS = {
  light: { paper: '#f6fbfa', card: '#ffffff', edge: '#bccfcb', ink: '#10201e', soft: '#4d605c', line: '#58706b', zone: '#0b776c' },
  dark: { paper: '#0f1c1b', card: '#1a2c2a', edge: '#3e5854', ink: '#e9f5f3', soft: '#abc1bd', line: '#8aa5a0', zone: '#63d8ca' },
}
export const FONT = "'Schibsted Grotesk Variable', system-ui, sans-serif"

export type State = 'down' | 'hit' | 'quiet' | undefined
const BADGE = { down: ['Down', '#b3261e', 48], hit: ['Affected', '#8a4b00', 68], quiet: ['Idle', '#4d605c', 40] } as const

/** The drawn part of the canvas. Anything marked data-ui is a control and is left out of saved pictures. */
export function Drawing({ d, cloud, selected, states, traffic, onGrab, onKey, onFocus }: {
  d: Diagram; /** Shows every part on this cloud, for the demo. */ cloud: Cloud | null; selected: string; states: Map<string, State> | null; traffic: boolean
  onGrab: (e: PointerEvent, id: string, how: 'move' | 'connect' | 'resize') => void; onKey: (e: KeyboardEvent, id: string) => void; onFocus: (id: string) => void
}) {
  const c = PAPERS[d.paper]
  const at = new Map(d.items.map((i) => [i.id, i]))
  const pairs = new Set(d.lines.map((l) => `${l.from} ${l.to}`))
  const paths = d.lines.map((l) => ({ l, points: route(at.get(l.from)!, at.get(l.to)!, pairs.has(`${l.to} ${l.from}`) ? (l.from < l.to ? 9 : -9) : 0) }))
  const calls = (id: string) => d.lines.filter((l) => l.from === id).map((l) => nameOf(at.get(l.to)!))
  const focus = (id: string) => ({ tabIndex: 0, role: 'button', onFocus: () => onFocus(id), onKeyDown: (e: KeyboardEvent) => onKey(e, id) })
  return (
    <>
      {d.zones.map((z) => (
        <g key={z.id} className="arch-in" transform={`translate(${z.x} ${z.y})`}>
          <rect width={z.w} height={z.h} rx={14} fill={c.zone} fillOpacity={0.07} stroke={c.zone} strokeWidth={1.5} strokeDasharray="6 5" pointerEvents="none" />
          <text x={16} y={25} fontSize={14} fontWeight={700} fill={c.zone}>{z.name || 'Zone'}</text>
          <g data-ui="" {...focus(z.id)} aria-label={`Zone: ${z.name || 'Zone'}`} className="arch-pick" onPointerDown={(e) => onGrab(e, z.id, 'move')}>
            <rect width={z.w} height={z.h} rx={14} fill="none" stroke={selected === z.id ? c.zone : 'transparent'} strokeWidth={selected === z.id ? 3 : 14} pointerEvents="stroke" />
            <rect width={z.w} height={34} rx={14} fill="transparent" />
          </g>
          {selected === z.id && <rect data-ui="" x={z.w - 9} y={z.h - 9} width={18} height={18} rx={4} fill={c.zone} className="cursor-nwse-resize" style={{ touchAction: 'none' }} onPointerDown={(e) => onGrab(e, z.id, 'resize')} />}
        </g>
      ))}
      {paths.map(({ l, points }, k) => {
        const s = states && [states.get(l.from), states.get(l.to)]
        const broken = !!s && s.some(Boolean)
        return <Wire key={l.id} l={l} points={points} c={c} k={k} broken={broken} selected={selected === l.id} traffic={traffic && !broken && k < 150} label={`Line from ${nameOf(at.get(l.from)!)} to ${nameOf(at.get(l.to)!)}`} focus={focus(l.id)} onGrab={onGrab} />
      })}
      {d.items.map((i, k) => (
        <Card key={i.id} i={i} k={k} cloud={cloud ?? i.cloud} c={c} selected={selected === i.id} state={states?.get(i.id)} calls={calls(i.id)} focus={focus(i.id)} onGrab={onGrab} />
      ))}
      {paths.map(({ l, points }) => {
        if (!l.label) return null
        const p = labelSpot(points)
        return <text key={l.id} x={p.x} y={p.y + 4.5} textAnchor="middle" fontSize={13} fontWeight={600} fill={c.ink} stroke={c.paper} strokeWidth={6} strokeLinejoin="round" paintOrder="stroke" pointerEvents="none">{l.label}</text>
      })}
    </>
  )
}

type Colors = (typeof PAPERS)['light']

function Wire({ l, points, c, k, broken, selected, traffic, label, focus, onGrab }: {
  l: Line; points: Point[]; c: Colors; k: number; broken: boolean; selected: boolean; traffic: boolean; label: string; focus: object; onGrab: (e: PointerEvent, id: string, how: 'move') => void
}) {
  const [p, q] = points.slice(-2)
  const len = Math.hypot(q.x - p.x, q.y - p.y) || 1
  const [ux, uy] = [(q.x - p.x) / len, (q.y - p.y) / len]
  const path = toPath([...points.slice(0, -1), { x: q.x - ux * 7, y: q.y - uy * 7 }])
  const long = pathLength(points)
  return (
    <g className={`arch-in ${broken ? 'arch-broken' : ''}`} style={{ '--wait': `${Math.min(k, 20) * 55 + 250}ms` } as CSSProperties}>
      {selected && <path data-ui="" d={path} fill="none" stroke="#14c8b6" strokeOpacity={0.45} strokeWidth={9} />}
      <path d={path} fill="none" stroke={c.line} strokeWidth={2} strokeDasharray={l.dashed ? '6 5' : undefined} />
      <path d={`M${q.x} ${q.y}L${q.x - ux * 10 - uy * 5} ${q.y - uy * 10 + ux * 5}L${q.x - ux * 10 + uy * 5} ${q.y - uy * 10 - ux * 5}Z`} fill={c.line} />
      {traffic && Array.from({ length: long > 260 ? 2 : 1 }, (_, n) => (
        <circle data-ui="" key={n} r={4.5} fill="#ff5a36" stroke={c.paper} strokeWidth={1.5} pointerEvents="none">
          <animateMotion dur={`${Math.max(0.8, long / 110)}s`} begin={`-${((k * 0.37 + n * (long / 220)) % 9).toFixed(2)}s`} repeatCount="indefinite" path={path} />
        </circle>
      ))}
      <path data-ui="" {...focus} aria-label={label} className="arch-pick" d={path} fill="none" stroke="transparent" strokeWidth={16} pointerEvents="stroke" onPointerDown={(e) => onGrab(e, l.id, 'move')} />
    </g>
  )
}

/** The provider's own icon where its licence allows, and ours everywhere else. */
export function Icon({ part, cloud, size, x = 0, y = 0 }: { part: Item['part']; cloud: Cloud; size: number; x?: number; y?: number }) {
  const theirs = official(part, cloud)
  return (
    <svg x={x} y={y} width={size} height={size} viewBox="0 0 46 46" aria-hidden="true" className="shrink-0">
      {theirs ? <image href={theirs} width={46} height={46} /> : (
        <>
          <rect width={46} height={46} rx={8} fill={FAMILIES[PARTS[part].family].color} />
          <path d={PARTS[part].icon} transform="translate(8 8) scale(1.25)" fill="none" stroke="#ffffff" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
    </svg>
  )
}

function Card({ i, k, cloud, c, selected, state, calls, focus, onGrab }: {
  i: Item; k: number; cloud: Cloud; c: Colors; selected: boolean; state: State; calls: string[]; focus: object; onGrab: (e: PointerEvent, id: string, how: 'move' | 'connect') => void
}) {
  const service = serviceName(i.part, cloud)
  const name = i.name || service
  const badge = state && BADGE[state]
  return (
    <g transform={`translate(${i.x} ${i.y})`} className="arch-card" data-state={state} data-selected={selected || undefined}>
      <g className="arch-in arch-pop" style={{ '--wait': `${Math.min(k, 20) * 55}ms` } as CSSProperties}>
        <g {...focus} data-card={i.id} aria-pressed={selected} aria-label={`${name}${name === service ? '' : `, ${service}`}${calls.length ? `. Calls ${calls.join(', ')}` : ''}${badge ? `. ${badge[0]}` : ''}`} className="arch-pick arch-body" onPointerDown={(e) => onGrab(e, i.id, 'move')}>
          <title>{name === service ? name : `${name} (${service})`}</title>
          {selected && <rect data-ui="" x={-5} y={-5} width={W + 10} height={H + 10} rx={15} fill="none" stroke="#14c8b6" strokeWidth={4} />}
          <rect width={W} height={H} rx={11} fill={c.card} stroke={c.edge} strokeWidth={1.5} />
          <Icon part={i.part} cloud={cloud} x={9} y={9} size={H - 18} />
          {name === service ? (
            <text key={service} className="arch-swap" x={H + 1} y={H / 2 + 5} fontSize={14} fontWeight={700} fill={c.ink}>{shorten(name, TEXT, 14)}</text>
          ) : (
            <>
              <text x={H + 1} y={29} fontSize={14} fontWeight={700} fill={c.ink}>{shorten(name, TEXT, 14)}</text>
              <text key={service} className="arch-swap" x={H + 1} y={46} fontSize={12} fill={c.soft}>{shorten(service, TEXT, 12)}</text>
            </>
          )}
        </g>
        {badge && (
          <g data-ui="" className="arch-badge" transform={`translate(${W - badge[2] - 8} -11)`} pointerEvents="none">
            <rect width={badge[2]} height={21} rx={6} fill={badge[1]} />
            <text x={badge[2] / 2} y={15} textAnchor="middle" fontSize={12.5} fontWeight={700} fill="#ffffff">{badge[0]}</text>
          </g>
        )}
        <g data-ui="" className="arch-port" data-port={i.id} transform={`translate(${W} ${H / 2})`} onPointerDown={(e) => onGrab(e, i.id, 'connect')}>
          <circle r={17} fill="transparent" />
          <circle r={10} fill="#00655b" stroke="#ffffff" strokeWidth={2} />
          <path d="M-4 0H4M1 -3L4 0L1 3" fill="none" stroke="#ffffff" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </g>
    </g>
  )
}
