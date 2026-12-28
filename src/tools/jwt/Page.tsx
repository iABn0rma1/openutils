import { useEffect, useMemo, useState } from 'react'
import { ToolPage } from '../../components/Layout'
import { CopyButton, Note, PanelHead } from '../../components/ui'
import { useNow } from '../../lib/hooks'
import { readShare } from '../../lib/share'
import { relative } from '../../lib/time'
import { format, parse } from '../json/parse'
import { Pass } from './Pass'
import { CLAIMS, clean, decode, findings, JwtError, sampleToken, status, TIME_CLAIMS, type Decoded } from './decode'

const PART = ['text-(--t-num)', 'text-accent', 'text-(--t-atom)']

function pretty(text: string) {
  try {
    return format(parse(text).root, '  ')
  } catch {
    return text
  }
}

const utc = (s: number) => {
  const d = new Date(s * 1000)
  return Number.isNaN(d.getTime()) ? 'not a real date' : d.toLocaleString('en-GB', { dateStyle: 'long', timeStyle: 'medium', timeZone: 'UTC' }) + ' UTC'
}

export default function JwtInspector() {
  const [token, setToken] = useState('')
  const now = useNow()
  useEffect(() => {
    const s = readShare(['token'] as const)
    // A made-up token, so a first visit has something to look at.
    setToken(s?.token ?? sampleToken(Date.now()))
  }, [])
  const result = useMemo(() => {
    if (!token.trim()) return null
    try {
      return { ok: decode(token) }
    } catch (e) {
      if (e instanceof JwtError) return { error: e.message }
      throw e
    }
  }, [token])

  return (
    <ToolPage id="jwt" headline="Papers, please. Read any token at a glance." docs={<Docs />}>
      <div className="grid gap-4 lg:grid-cols-[2fr_3fr]">
        <section className="panel self-start" aria-label="Token">
          <PanelHead title="Token">
            <button type="button" className="btn" onClick={() => setToken(sampleToken(Date.now()))}>Sample</button>
            <button type="button" className="btn" disabled={!token} onClick={() => setToken('')}>Clear</button>
          </PanelHead>
          <textarea
            aria-label="JWT to decode"
            className="block h-52 w-full resize-y bg-panel p-3 font-mono text-[13.5px] leading-relaxed break-all -outline-offset-2 placeholder:text-soft"
            placeholder="Paste a token. A Bearer prefix is fine."
            spellCheck={false}
            autoComplete="off"
            value={token}
            onChange={(e) => setToken(e.target.value)}
          />
          <div className="space-y-3 border-t border-line p-3">
            {result?.error && <Note tone="bad"><strong>This token cannot be decoded.</strong> {result.error}</Note>}
            {result?.ok && (
              <p className="max-h-48 overflow-auto font-mono text-[13px] leading-relaxed break-all">
                {result.ok.parts.map((p, i) => <span key={i} className={PART[i]}>{i > 0 && <span className="text-ink">.</span>}{p}</span>)}
              </p>
            )}
            <Note tone="warn">
              <strong>Decoding is not verifying.</strong> Anyone can create a token that decodes correctly. Only a server that checks the signature with the right key can tell if it is genuine.
            </Note>
          </div>
        </section>
        <div className="min-w-0 space-y-4">
          {result?.ok && now ? <Report d={result.ok} now={now} /> : (
            <section className="panel p-6 text-soft">
              {result?.error ? 'The header, payload and claims appear here once the token decodes.' : 'Paste a token to see its claims, when it expires and anything that looks wrong. The page does not save it.'}
            </section>
          )}
        </div>
      </div>
      {result?.ok && clean(token).length > 4096 && (
        <div className="mt-4"><Note tone="warn">This token is over 4 KB, the usual limit for one cookie. Some servers also reject headers this large.</Note></div>
      )}
    </ToolPage>
  )
}

function Report({ d, now }: { d: Decoded; now: number }) {
  const s = status(d.payload, now)
  const exp = d.payload.exp as number
  const issues = findings(d, now)
  return (
    <>
      <Pass d={d} now={now} />
      <Note tone={s === 'current' ? 'good' : s === 'no-expiry' || s === 'early' ? 'warn' : 'bad'}>
        <span className="text-base">
          {s === 'expired' && <><strong>Expired {relative(exp * 1000, now)}</strong>, on {utc(exp)}.</>}
          {s === 'current' && <><strong>Not expired.</strong> It expires {relative(exp * 1000, now)}, on {utc(exp)}.</>}
          {s === 'early' && <><strong>Not usable yet.</strong> It becomes valid {relative((d.payload.nbf as number) * 1000, now)}, on {utc(d.payload.nbf as number)}.</>}
          {s === 'no-expiry' && <><strong>This token never expires.</strong> It has no exp claim, so a leaked copy works until the key changes.</>}
          {s === 'unreadable' && <><strong>The expiry cannot be read.</strong> Servers will most likely reject this token.</>}
        </span>
      </Note>
      {issues.length > 0 && (
        <Note tone="bad"><ul className="space-y-1">{issues.map((x) => <li key={x}>{x}</li>)}</ul></Note>
      )}
      <section className="panel">
        <PanelHead title="Claims" />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <tbody>
              {Object.entries(d.payload).map(([k, v]) => (
                <tr key={k} className="border-b border-line align-top last:border-0">
                  <th scope="row" className="w-px px-3 py-2.5 font-mono font-bold">{k}</th>
                  <td className="px-3 py-2.5">
                    <p className="font-mono break-words">{typeof v === 'string' ? v : JSON.stringify(v)}</p>
                    {TIME_CLAIMS.has(k) && typeof v === 'number' && <p className="mt-0.5">{utc(v)}, {relative(v * 1000, now)}</p>}
                    {Object.hasOwn(CLAIMS, k) && <p className="mt-0.5 text-soft">{CLAIMS[k]}</p>}
                  </td>
                </tr>
              ))}
              {Object.keys(d.payload).length === 0 && <tr><td className="p-3 text-soft">The payload is empty.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
      <div className="grid gap-4 md:grid-cols-2">
        {([['Header', d.headerText, PART[0]], ['Payload', d.payloadText, PART[1]]] as const).map(([name, text, color]) => (
          <section key={name} className="panel min-w-0">
            <PanelHead title={name}><CopyButton text={() => pretty(text)} /></PanelHead>
            <pre className={`max-h-80 overflow-auto p-3 font-mono text-[13px] leading-relaxed ${color}`}>{pretty(text)}</pre>
          </section>
        ))}
      </div>
      <p className="text-sm text-(--stage-ink)">Signature: {d.signatureBytes} bytes, not checked.</p>
    </>
  )
}

function Docs() {
  return (
    <>
      <h2>What is inside a JWT</h2>
      <p>
        A JSON Web Token is three pieces of text joined by dots. The <strong>header</strong> says how it was signed, the{' '}
        <strong>payload</strong> holds the claims, and the <strong>signature</strong> lets a server detect changes. The first two are
        encoded, not encrypted, so anyone holding the token can read them. Never put secrets in a payload.
      </p>
      <h2>Why a token gets rejected</h2>
      <ul>
        <li><strong>jwt expired.</strong> The current time is past <code>exp</code>. Request a new token.</li>
        <li><strong>jwt not active.</strong> The current time is before <code>nbf</code>. This is often a clock that is slightly off; most libraries have a leeway setting for it.</li>
        <li><strong>invalid signature.</strong> The key is wrong, or the token was changed. Check that both services use the same key and environment.</li>
        <li><strong>jwt malformed.</strong> The token was cut short, or sent with quotes or an extra <code>Bearer</code>.</li>
        <li><strong>audience or issuer invalid.</strong> <code>aud</code> or <code>iss</code> does not match what the server expects, even down to a trailing slash.</li>
      </ul>
      <h2>Checking when a token expires</h2>
      <p>
        A JWT keeps its expiration in the <code>exp</code> claim, as a <a href="/unix-timestamp-converter">Unix timestamp</a> in seconds. The checker turns it into a date in your time
        zone and tells you whether it has passed. A common bug is writing milliseconds there, which gives a token that lasts for thousands of years.
      </p>
      <h2>Parser, debugger or verifier?</h2>
      <p>
        This is a JWT parser and debugger: it reads the token and points out what looks wrong. It does not verify the signature, so it cannot tell you that a token is genuine. Your
        server has to do that with its key.
      </p>
      <h2>Is it safe to paste a token here?</h2>
      <p>
        The token is decoded by code running in this tab, is not saved, and the page's security policy blocks connections to other sites. Still, a
        live token works like a password, so prefer an expired or test one when you can.
      </p>
    </>
  )
}
