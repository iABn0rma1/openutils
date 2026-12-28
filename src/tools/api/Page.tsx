import { useEffect, useMemo, useRef, useState } from 'react'
import { Editor } from '../../components/Editor'
import { ToolPage } from '../../components/Layout'
import { CopyButton, markUsed, Note, PanelHead, Tabs } from '../../components/ui'
import { bytes } from '../../lib/bytes'
import { readShare } from '../../lib/share'
import { format, parse } from '../json/parse'
import { Wire } from './Wire'
import { blockedHeaders, blocker, buildHeaders, buildUrl, forHistory, hasBody, METHODS, readHistory, RequestError, toCurl, type Draft, type Entry, type Method, type Pair } from './request'

const STORE = 'openutils:api-history'
const KEEP = 30
const SHOW_LIMIT = 1_000_000
const blank = (): Pair => ({ name: '', value: '', on: true })
const EMPTY: Draft = { method: 'GET', url: '', params: [blank()], headers: [blank()], body: '' }
const EXAMPLE: Draft = { method: 'GET', url: 'https://api.github.com/search/repositories', params: [{ name: 'q', value: 'json formatter', on: true }, { name: 'per_page', value: '3', on: true }, blank()], headers: [{ name: 'Accept', value: 'application/vnd.github+json', on: true }, blank()], body: '' }

interface Reply {
  status: number
  statusText: string
  ms: number
  size: number
  headers: [string, string][]
  /** Null when the response is not text. */
  text: string | null
  blob: Blob
}

function Pairs({ pairs, onChange, noun }: { pairs: Pair[]; onChange: (p: Pair[]) => void; noun: string }) {
  const set = (i: number, patch: Partial<Pair>) => {
    const next = pairs.map((p, k) => (k === i ? { ...p, ...patch } : p))
    if (next.at(-1)!.name || next.at(-1)!.value) next.push(blank())
    onChange(next)
  }
  return (
    <ul className="space-y-2 p-3">
      {pairs.map((p, i) => (
        <li key={i} className="flex items-center gap-2">
          <input type="checkbox" className="size-4 shrink-0 accent-(--accent)" aria-label={`Send ${noun} ${i + 1}`} checked={p.on} onChange={(e) => set(i, { on: e.target.checked })} />
          <input className="field w-2/5 min-w-0 font-mono" placeholder="Name" aria-label={`${noun} ${i + 1} name`} spellCheck={false} autoComplete="off" value={p.name} onChange={(e) => set(i, { name: e.target.value })} />
          <input className="field min-w-0 flex-1 font-mono" placeholder="Value" aria-label={`${noun} ${i + 1} value`} spellCheck={false} autoComplete="off" value={p.value} onChange={(e) => set(i, { value: e.target.value })} />
          <button type="button" className="btn size-9 shrink-0 px-0" aria-label={`Remove ${noun} ${i + 1}`} disabled={pairs.length === 1 && !p.name && !p.value} onClick={() => onChange(pairs.length === 1 ? [blank()] : pairs.filter((_, k) => k !== i))}>×</button>
        </li>
      ))}
    </ul>
  )
}

export default function ApiPlayground() {
  const [d, setD] = useState<Draft>(EXAMPLE)
  const [tab, setTab] = useState<'params' | 'headers' | 'body'>('params')
  const [view, setView] = useState<'body' | 'headers'>('body')
  const [reply, setReply] = useState<Reply | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [history, setHistory] = useState<Entry[]>([])
  const abort = useRef<AbortController>(null)

  useEffect(() => {
    const s = readShare(['url'] as const)
    if (s?.url) setD({ ...EMPTY, url: s.url })
    try {
      setHistory(readHistory(localStorage.getItem(STORE)))
    } catch {
      /* Storage is blocked: history lasts for this visit only. */
    }
    return () => abort.current?.abort()
  }, [])

  /** The example's query and headers belong to its address, so they leave with it. */
  const setUrl = (url: string) => setD((x) => ({ ...x, url, ...(x.params === EXAMPLE.params && { params: [blank()] }), ...(x.headers === EXAMPLE.headers && { headers: [blank()] }) }))
  const patch = (p: Partial<Draft>) => setD((x) => ({ ...x, ...p }))
  const remember = (list: Entry[]) => {
    setHistory(list)
    try {
      localStorage.setItem(STORE, JSON.stringify(list))
    } catch {
      /* As above. */
    }
  }

  const send = async () => {
    setError('')
    setReply(null)
    let url: URL
    let headers: [string, string][]
    try {
      url = buildUrl(d)
      headers = buildHeaders(d)
    } catch (e) {
      if (e instanceof RequestError) return setError(e.message)
      throw e
    }
    const stop = blocker(url, location)
    if (stop) return setError(stop)
    const ctl = (abort.current = new AbortController())
    setBusy(true)
    const start = performance.now()
    let status: number | null = null
    try {
      const res = await fetch(url, { method: d.method, headers, body: hasBody(d) ? d.body : undefined, signal: ctl.signal, credentials: 'omit', cache: 'no-store' })
      status = res.status
      const buf = await res.arrayBuffer()
      const ms = performance.now() - start
      let text: string | null
      try {
        text = new TextDecoder('utf-8', { fatal: true }).decode(buf)
        if (text.includes('\0')) text = null
      } catch {
        text = null
      }
      setReply({ status, statusText: res.statusText, ms, size: buf.byteLength, headers: [...res.headers], text, blob: new Blob([buf], { type: 'application/octet-stream' }) })
      setView('body')
    } catch {
      setError(
        ctl.signal.aborted ? 'Cancelled.'
        : status !== null ? `The server answered ${status}, but the connection closed before the whole response arrived.`
        : 'The browser could not get a response, and does not tell pages why. Most often the API does not allow requests from other websites (CORS). The address may also be wrong, or the server may be down. Copy the request as cURL to run it without the CORS limit.',
      )
    }
    setBusy(false)
    if (!ctl.signal.aborted) remember([{ id: Date.now(), draft: forHistory(d), status }, ...history].slice(0, KEEP))
  }

  const curl = useMemo(() => {
    try {
      return toCurl(d)
    } catch {
      return null
    }
  }, [d])
  const host = useMemo(() => {
    try {
      return buildUrl(d).host
    } catch {
      return ''
    }
  }, [d])
  const dropped = blockedHeaders(d)
  const pretty = useMemo(() => {
    if (!reply?.text) return null
    try {
      return format(parse(reply.text).root, '  ')
    } catch {
      return null
    }
  }, [reply])
  const shown = pretty ?? reply?.text ?? ''
  const count = (l: Pair[]) => l.filter((p) => p.on && p.name.trim()).length
  const name = (s: string, n: number) => (n ? `${s} (${n})` : s)

  return (
    <ToolPage id="api" headline="Say hello to any API." pitch="No account, no request limit, no server of ours reading your keys." band="#3d1206" docs={<Docs />}>
      <Wire host={host} state={busy ? 'busy' : reply ? 'done' : error ? 'failed' : 'idle'} status={reply?.status} ms={reply?.ms} />
      <form
        className="panel mb-4 flex flex-wrap gap-2 p-3"
        onSubmit={(e) => {
          e.preventDefault()
          send()
        }}
      >
        <select className="field min-h-11 font-semibold" aria-label="Method" value={d.method} onChange={(e) => patch({ method: e.target.value as Method })}>
          {METHODS.map((m) => <option key={m}>{m}</option>)}
        </select>
        <input className="field min-h-11 min-w-0 flex-1 basis-64 font-mono" aria-label="URL" placeholder="https://api.example.com/orders" inputMode="url" spellCheck={false} autoCapitalize="off" autoComplete="off" value={d.url} onChange={(e) => setUrl(e.target.value)} />
        {busy ? <button type="button" className="btn min-h-11 min-w-24" onClick={() => abort.current?.abort()}>Cancel</button>
          : <button type="submit" className="btn btn-main min-h-11 min-w-24">Send</button>}
      </form>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="min-w-0 space-y-4">
          <section className="panel" aria-label="Request">
            <Tabs label="Request parts" value={tab} onChange={setTab} tabs={[['params', name('Query', count(d.params))], ['headers', name('Headers', count(d.headers))], ['body', 'Body']]} />
            {tab === 'params' && <Pairs noun="Parameter" pairs={d.params} onChange={(params) => patch({ params })} />}
            {tab === 'headers' && <Pairs noun="Header" pairs={d.headers} onChange={(headers) => patch({ headers })} />}
            {tab === 'body' && (d.method === 'GET'
              ? <p className="p-4 text-sm text-soft">GET requests have no body. Choose another method to add one.</p>
              : <>
                  <Editor value={d.body} onChange={(body) => patch({ body })} label="Request body" language="json" placeholder='{"name": "value"}' className="h-60" onSubmit={send} />
                  <div className="flex flex-wrap items-center gap-3 border-t border-line p-3">
                    <button type="button" className="btn" disabled={!d.body.trim()} onClick={() => { try { patch({ body: format(parse(d.body).root, '  ') }) } catch (e) { setError(`The body is not valid JSON. ${(e as Error).message}`) } }}>Format JSON</button>
                    <p className="text-sm text-soft">Sent as JSON when it looks like JSON, unless you set a Content-Type.</p>
                  </div>
                </>)}
            {dropped.length > 0 && <div className="px-3 pb-3"><Note tone="warn">Your browser will not send {dropped.join(', ')}, because web pages may not set {dropped.length === 1 ? 'it' : 'them'}. cURL will.</Note></div>}
          </section>
          <section className="panel">
            <PanelHead title="As cURL"><CopyButton text={curl ?? ''} disabled={!curl} label="Copy cURL" /></PanelHead>
            <pre className="max-h-56 overflow-auto p-3 font-mono text-[13px] leading-relaxed">{curl ?? <span className="font-sans text-sm text-soft">Enter a URL to see the command. It includes any keys you typed, so take care where you paste it.</span>}</pre>
          </section>
          <section className="panel">
            <PanelHead title="History">
              <button type="button" className="btn" disabled={!history.length} onClick={() => remember([])}>Clear history</button>
            </PanelHead>
            {history.length ? (
              <ul className="max-h-64 divide-y divide-line overflow-auto">
                {history.map((h) => (
                  <li key={h.id}>
                    <button type="button" className="flex w-full gap-3 px-3 py-2 text-left text-sm -outline-offset-2 hover:bg-sunk" onClick={() => setD(h.draft)}>
                      <span className="w-14 shrink-0 font-semibold">{h.draft.method}</span>
                      <span className="min-w-0 flex-1 truncate font-mono">{h.draft.url}</span>
                      <span className="shrink-0 text-soft">{h.status ?? 'No reply'}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : <p className="p-3 text-sm text-soft">Requests you send are kept here, in this browser only. Values that look like keys or passwords are left out.</p>}
          </section>
        </div>

        <section className="panel min-w-0 self-start" aria-label="Response">
          <PanelHead title="Response">
            {reply && (
              <p className="flex flex-wrap items-center gap-x-4 text-sm" role="status">
                <strong className={reply.status < 400 ? 'text-good' : 'text-bad'}>{reply.status} {reply.statusText}</strong>
                <span className="text-soft">{Math.round(reply.ms)} ms</span>
                <span className="text-soft">{bytes(reply.size)}</span>
              </p>
            )}
          </PanelHead>
          {error && <div className="p-3"><Note tone="bad">{error}</Note></div>}
          {busy && <p className="p-4 text-sm text-soft">Waiting for the server…</p>}
          {!reply && !error && !busy && (
            <div className="space-y-4 p-4">
              <p className="text-sm text-soft">Press Send to see the status, headers and body here. Nothing has been sent yet.</p>
              <button type="button" className="btn" onClick={() => setD(EXAMPLE)}>Load an example</button>
            </div>
          )}
          {reply && (
            <>
              <Tabs label="Response parts" value={view} onChange={setView} tabs={[['body', 'Body'], ['headers', `Headers (${reply.headers.length})`]]} />
              {view === 'headers' ? (
                <div>
                  <dl className="divide-y divide-line font-mono text-[13px]">
                    {reply.headers.map(([k, v]) => <div key={k} className="px-3 py-2 sm:flex sm:gap-4"><dt className="w-44 shrink-0 font-bold break-words">{k}</dt><dd className="min-w-0 break-words">{v}</dd></div>)}
                  </dl>
                  <p className="p-3 text-sm text-soft">Browsers only show pages the headers an API chooses to expose, so there may be more.</p>
                </div>
              ) : reply.size === 0 ? <p className="p-4 text-sm text-soft">The response has no body.</p> : (
                <>
                  <div className="flex flex-wrap gap-2 border-b border-line p-3">
                    <CopyButton text={shown} disabled={reply.text === null} label="Copy body" />
                    <button type="button" className="btn" onClick={() => { const url = URL.createObjectURL(reply.blob); const a = document.createElement('a'); a.href = url; a.download = pretty ? 'response.json' : reply.text === null ? 'response.bin' : 'response.txt'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); markUsed() }}>Download</button>
                  </div>
                  {reply.text === null ? <p className="p-4 text-sm text-soft">This response is not text. Download it to open it.</p> : (
                    <>
                      <Editor value={shown.slice(0, SHOW_LIMIT)} label="Response body" language={pretty ? 'json' : 'text'} className="h-[32rem]" />
                      {shown.length > SHOW_LIMIT && <p className="border-t border-line p-3 text-sm text-soft">Showing the first part. Copy and download include everything.</p>}
                    </>
                  )}
                </>
              )}
            </>
          )}
        </section>
      </div>
    </ToolPage>
  )
}

function Docs() {
  return (
    <>
      <h2>Why some APIs do not answer</h2>
      <p>
        Browsers let a website read an API's response only if the API agrees, using CORS headers. Public APIs such as GitHub's usually do. Internal APIs and
        many paid ones do not, so requests from this page fail even though the same request works in a terminal. Your options:
      </p>
      <ul>
        <li>Copy the request as cURL and run it in a terminal, where CORS does not apply.</li>
        <li>If the API is yours, allow this site's address in its CORS settings while you develop.</li>
      </ul>
      <p>Some tools avoid this by sending requests through their own server. This one does not, because that server would see your keys and data.</p>
      <h2>Testing an API on your own computer</h2>
      <p>
        Requests to <code>localhost</code> work in most browsers once your API allows this site through CORS. Your browser may also ask for permission to reach your
        local network. Safari blocks these requests from https pages, so use Chrome, Edge or Firefox.
      </p>
      <h2>What is saved</h2>
      <p>
        The last 30 requests are kept in this browser. Headers and parameters with names like <code>Authorization</code>, <code>token</code> or{' '}
        <code>api_key</code> are saved without their values, and bodies that mention them are not saved. Responses are never saved, and your cookies are never sent.
      </p>
    </>
  )
}
