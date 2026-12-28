import { relative } from '../../lib/time'
import { status, type Decoded } from './decode'

const say = (v: unknown): string => (v === undefined ? '' : typeof v === 'string' ? v : Array.isArray(v) && v.every((x) => typeof x === 'string') ? v.join(', ') : JSON.stringify(v))
const real = (v: unknown): v is number => typeof v === 'number' && Math.abs(v) < 8.64e12
const when = (s: number) => new Date(s * 1000).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }) + ' UTC'

export function left(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  const two = (n: number) => String(n).padStart(2, '0')
  const days = Math.floor(s / 86_400)
  return days ? `${days}d ${two(Math.floor(s / 3600) % 24)}h ${two(Math.floor(s / 60) % 60)}m` : `${two(Math.floor(s / 3600))}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`
}

const STAMP = { expired: 'Expired', current: 'In date', early: 'Not yet', 'no-expiry': 'No expiry', unreadable: 'Unreadable' }

/** The token laid out the way border control would want it. */
export function Pass({ d, now }: { d: Decoded; now: number }) {
  const p = d.payload
  const s = status(p, now)
  const bad = s === 'expired' || s === 'unreadable'
  const start = real(p.iat) ? p.iat * 1000 : real(p.nbf) ? p.nbf * 1000 : null
  const end = real(p.exp) ? p.exp * 1000 : null
  const used = start !== null && end !== null && end > start ? Math.min(1, Math.max(0, (now - start) / (end - start))) : null
  const facts = ([
    ['Issued by', say(p.iss)], ['For use at', say(p.aud)], ['Allowed to', say(p.scope ?? p.scp ?? p.roles)], ['Signed with', say(d.header.alg)],
    ['Issued', real(p.iat) ? when(p.iat) : ''], ['Expires', real(p.exp) ? when(p.exp) : 'Never'],
  ] as const).filter(([, v]) => v)
  return (
    <section aria-label="Token pass" className="panel shadow-2xl">
      <div className="flex justify-between gap-4 bg-accent px-5 py-2.5 text-sm font-bold text-on-accent"><span>Token pass</span><span className="font-mono">{say(d.header.typ) || 'JWT'}</span></div>
      <div className="grid gap-6 p-5 sm:grid-cols-[1fr_auto] sm:p-7">
        <div className="min-w-0">
          <p className="text-sm text-soft">Holder</p>
          <p className="text-3xl font-extrabold tracking-tight break-words">{say(p.name) || say(p.email) || say(p.sub) || 'Nobody named'}</p>
          {p.name !== undefined && p.sub !== undefined && <p className="mt-0.5 font-mono text-sm break-words text-soft">{say(p.sub)}</p>}
          <dl className="mt-5 grid gap-x-6 gap-y-3 sm:grid-cols-2">
            {facts.map(([k, v]) => <div key={k} className="min-w-0"><dt className="text-sm text-soft">{k}</dt><dd className="font-semibold break-words">{v}</dd></div>)}
          </dl>
        </div>
        <div key={s} className={`stamp self-center justify-self-center px-5 py-3 text-center ${bad ? 'text-bad' : s === 'current' ? 'text-good' : 'text-warn'}`}>
          <p className="text-2xl leading-none font-extrabold uppercase">{STAMP[s]}</p>
          <p className="mt-1.5 text-xs font-bold">Signature not checked</p>
        </div>
      </div>
      {end !== null && (
        <div className="border-t border-line px-5 py-4 sm:px-7">
          <p className="flex flex-wrap items-baseline justify-between gap-x-4">
            {end > now ? <><span className="text-sm text-soft">Time left</span><strong className="font-mono text-4xl tracking-tight tabular-nums">{left(end - now)}</strong></> : <><span className="text-sm text-soft">Ran out</span><strong className="text-2xl">{relative(end, now)}</strong></>}
          </p>
          {used !== null && <div role="img" aria-label={`${Math.round(used * 100)}% of its life is used`} className="mt-3 h-3 overflow-hidden rounded-full bg-wash"><div className={`h-full rounded-full ${bad ? 'bg-bad' : 'bg-accent'}`} style={{ width: `${used * 100}%` }} /></div>}
        </div>
      )}
      <p aria-hidden="true" className="overflow-hidden border-t border-line bg-sunk px-5 py-3 font-mono text-[13px] leading-relaxed break-all text-soft sm:px-7" style={{ maxHeight: '4.4rem' }}>{d.parts.join('<<')}</p>
    </section>
  )
}
