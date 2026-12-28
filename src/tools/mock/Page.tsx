import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Editor } from '../../components/Editor'
import { Shell, Title } from '../../components/Layout'
import { toolById } from '../../site'
import { Thanks, useThanks } from '../../components/Support'
import { CopyButton, Note, ShareButton } from '../../components/ui'
import { download } from '../../lib/download'
import { readShare } from '../../lib/share'
import { JsonError, parse } from '../json/parse'
import './board.css'
import { applyRecord, emptyResource, endpointsFor, METHODS, nameProblem, newId, readProject, RecordError, renameResource, starter, type Endpoint, type Field, type Project, type Resource } from './project'
import { createMock, record, type MockReply } from './runtime.js'
import { FILE, serverFile } from './server'
import { CheckedInput, EndpointSettings, FieldTable } from './Settings'

const STORE = 'openutils:mock'
const pretty = (v: unknown) => JSON.stringify(v, null, 2)
interface Call { method: string; url: string; body: string }
interface Logged extends Call { n: number; status: number; ms: number }

/** Requests that play on a first visit, so the board is alive before anyone touches it. */
const TOUR: Call[] = [
  { method: 'GET', url: '/orders/1042', body: '' },
  { method: 'POST', url: '/orders', body: pretty({ customerId: 3, product: 'Desk lamp', quantity: 1, total: 39.9, status: 'paid' }) },
  { method: 'GET', url: '/customers?limit=2', body: '' },
  { method: 'PATCH', url: '/orders/1067', body: pretty({ status: 'shipped' }) },
  { method: 'POST', url: '/login', body: pretty({ email: 'priya.nair@example.com' }) },
  { method: 'DELETE', url: '/orders/1043', body: '' },
  { method: 'GET', url: '/orders?sort=-total&limit=2', body: '' },
]

const problemWith = (raw: string): string => {
  try {
    parse(raw)
    return ''
  } catch (e) {
    return e instanceof JsonError ? `Line ${e.at.line}, column ${e.at.column}. ${e.message}` : String(e)
  }
}

export default function MockApiGenerator() {
  const [project, setProject] = useState<Project>(starter)
  const [chosen, setChosen] = useState('orders')
  const [fresh, setFresh] = useState(true)
  const [side, setSide] = useState<'record' | 'fields'>('record')
  const [draft, setDraft] = useState(() => pretty(project.resources[0].example))
  const [recordError, setRecordError] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [call, setCall] = useState<Call>({ method: 'GET', url: '/orders?limit=2', body: '' })
  const [reply, setReply] = useState<(MockReply & { n: number }) | null>(null)
  const [waiting, setWaiting] = useState(false)
  const [log, setLog] = useState<Logged[]>([])
  const [hit, setHit] = useState<{ id: string | null; n: number; method: string }>({ id: null, n: 0, method: '' })
  const [touring, setTouring] = useState(false)
  const [message, setMessage] = useState('')
  const thanks = useThanks()
  const count = useRef(0)
  const save = useRef<Project | null>(null)

  const mock = useMemo(() => createMock(project), [project])
  const latest = useRef(mock)
  latest.current = mock
  const names = project.resources.map((r) => r.name)
  const resource = project.resources.find((r) => r.name === chosen) ?? project.resources[0]

  const send = useCallback(async (c: Call) => {
    const n = ++count.current
    setCall(c)
    const r = latest.current.handle({ method: c.method, url: c.url.startsWith('/') ? c.url : `/${c.url}`, body: c.body })
    setHit({ id: r.endpoint, n, method: c.method })
    if (r.delay) {
      setWaiting(true)
      await new Promise((done) => setTimeout(done, r.delay))
    }
    if (count.current !== n) return
    setWaiting(false)
    setReply({ ...r, n })
    setLog((l) => [{ ...c, n, status: r.status, ms: r.delay }, ...l].slice(0, 30))
  }, [])

  const show = useCallback((p: Project) => {
    setProject(p)
    const first = p.resources[0]
    setChosen(first?.name ?? '')
    setDraft(first ? pretty(first.example) : '')
    setRecordError('')
    setOpen(null)
    setLog([])
    setReply(null)
    const e = p.endpoints.find((x) => x.method === 'GET' && !/[:{]/.test(x.path))
    setCall({ method: e ? 'GET' : 'POST', url: e ? e.path : (p.endpoints[0]?.path ?? '/'), body: '' })
  }, [])

  useEffect(() => {
    const load = (raw: string | null | undefined) => {
      try {
        return readProject(JSON.parse(raw ?? 'null'))
      } catch {
        return null
      }
    }
    const shared = load(readShare(['project'] as const)?.project)
    let kept: Project | null = null
    try {
      kept = load(localStorage.getItem(STORE))
    } catch {
      /* Storage is blocked: start from the example. */
    }
    const p = shared ?? kept
    if (p) {
      setFresh(false)
      show(p)
    } else {
      send({ method: 'GET', url: '/orders?limit=2', body: '' })
      setTouring(!matchMedia('(prefers-reduced-motion: reduce)').matches)
    }
  }, [send, show])

  useEffect(() => {
    if (!touring) return
    let i = 0
    const timer = setInterval(() => {
      if (document.visibilityState === 'hidden') return
      send(TOUR[i++])
      if (i === TOUR.length) setTouring(false)
    }, 1500)
    const stop = () => setTouring(false)
    window.addEventListener('pointerdown', stop, true)
    window.addEventListener('keydown', stop, true)
    return () => {
      clearInterval(timer)
      window.removeEventListener('pointerdown', stop, true)
      window.removeEventListener('keydown', stop, true)
    }
  }, [touring, send])

  const edit = (p: Project) => {
    setProject(p)
    setFresh(false)
    save.current = p
  }
  useEffect(() => {
    const write = () => {
      if (!save.current) return
      try {
        localStorage.setItem(STORE, JSON.stringify(save.current))
        save.current = null
        setMessage('')
      } catch {
        setMessage('Not saved. This browser is blocking storage, so save a copy as a file.')
      }
    }
    const t = setTimeout(write, 400)
    window.addEventListener('pagehide', write)
    return () => {
      clearTimeout(t)
      window.removeEventListener('pagehide', write)
    }
  }, [project])

  const setResource = (r: Resource) => edit({ ...project, resources: project.resources.map((x) => (x.name === resource.name ? r : x)) })
  const choose = (r: Resource) => {
    setChosen(r.name)
    setDraft(pretty(r.example))
    setRecordError('')
  }
  const onRecord = (raw: string) => {
    setDraft(raw)
    const bad = problemWith(raw)
    if (bad) return setRecordError(bad)
    try {
      setResource(applyRecord(resource, JSON.parse(raw), names))
      setRecordError('')
    } catch (e) {
      if (!(e instanceof RecordError)) throw e
      setRecordError(e.message)
    }
  }
  const onFields = (fields: Field[], touched: string) => {
    // The changed field gets a new sample value; the others keep theirs.
    const drop = (o: Record<string, unknown>, [k, ...rest]: string[]): Record<string, unknown> => {
      if (!Object.hasOwn(o, k)) return o
      const { [k]: value, ...left } = o
      return rest.length && value && typeof value === 'object' ? { ...left, [k]: drop(value as Record<string, unknown>, rest) } : left
    }
    const next = { ...resource, fields, example: touched === '' ? resource.example : drop(resource.example, touched.split('.')) }
    next.example = record(project, next, 0, Date.now())
    setResource(next)
    setDraft(pretty(next.example))
    setRecordError('')
  }
  const addResource = () => {
    const name = ['products', 'users', 'posts', 'items', 'tasks'].find((n) => !names.includes(n)) ?? `list${names.length + 1}`
    const r = applyRecord(emptyResource(name), { id: 1, name: name === 'products' ? 'Oak shelf' : 'Sofia Rossi' }, names)
    edit({ ...project, resources: [...project.resources, r], endpoints: [...project.endpoints, ...endpointsFor(name)] })
    choose(r)
    setSide('record')
  }
  const removeResource = () => {
    if (!confirm(`Remove ${resource.name} and its endpoints?`)) return
    const p = { ...project, resources: project.resources.filter((r) => r !== resource), endpoints: project.endpoints.filter((e) => e.resource !== resource.name) }
    edit(p)
    if (p.resources[0]) choose(p.resources[0])
  }
  const setEndpoint = (e: Endpoint) => edit({ ...project, endpoints: project.endpoints.map((x) => (x.id === e.id ? e : x)) })
  const addEndpoint = () => {
    let n = 1
    while (project.endpoints.some((e) => e.path === `/custom${n > 1 ? n : ''}`)) n++
    const e: Endpoint = { id: newId(), method: 'GET', path: `/custom${n > 1 ? n : ''}`, action: 'custom', resource: '', status: 200, delay: 0, fail: 0, body: '{\n  "message": "Hello from {{city}}"\n}' }
    edit({ ...project, endpoints: [...project.endpoints, e] })
    setOpen(e.id)
  }
  const reset = () => {
    if (!fresh && !confirm('Start again from the example? This replaces your current API.')) return
    try {
      localStorage.removeItem(STORE)
    } catch {
      /* Nothing was stored. */
    }
    save.current = null
    setFresh(true)
    show(starter())
  }

  /** Fills in a real id and a sensible body, then sends it. */
  const tryEndpoint = (e: Endpoint) => {
    const r = project.resources.find((x) => x.name === e.resource)
    const { id, ...rest } = r?.example ?? {}
    const first = Object.entries(rest)
    const body = e.action === 'create' || e.action === 'replace' ? pretty(rest) : e.action === 'update' ? pretty(Object.fromEntries(first.slice(-1))) : e.action === 'custom' && e.method !== 'GET' ? pretty({ email: 'mei.tanaka@example.com' }) : ''
    const url = e.path.replace(/:([\w-]+)|\{([\w-]+)\}/g, (_, a, b) => encodeURIComponent(String((a ?? b) === 'id' ? (id ?? 1) : 1)))
    send({ method: e.method, url: e.action === 'list' && !r?.envelope ? `${url}?limit=5` : url, body })
  }

  const openFile = async (f?: File) => {
    if (!f) return
    let p: Project | null = null
    try {
      p = readProject(JSON.parse(await f.text()))
    } catch {
      /* Reported below. */
    }
    if (!p) return setMessage('That file is not a project saved from this page.')
    setMessage('')
    show(p)
    edit(p)
  }
  const downloadServer = () => {
    download(FILE, serverFile(project), 'text/javascript')
    thanks.show()
  }

  return (
    <Shell current="mock">
      <section aria-label="Mock API Generator" className="board">
        <div className="mx-auto max-w-[100rem] px-4 pt-3 pb-8 sm:px-6">
          <div className="flex flex-wrap items-center gap-2">
            <Title page={toolById('mock')} className="mr-3 text-lg tracking-tight" rest="max-lg:sr-only font-normal text-sm" />
            <button type="button" className="btn" onClick={reset}>{fresh ? 'Replay example' : 'Start again'}</button>
            <label className="btn focus-within:outline-2 focus-within:outline-accent">Open project<input type="file" accept=".json,application/json" className="sr-only" onChange={(e) => (openFile(e.target.files?.[0]), (e.target.value = ''))} /></label>
            <button type="button" className="btn" onClick={() => download('mock-api.json', pretty(project), 'application/json')}>Save project</button>
            <ShareButton state={() => ({ project: JSON.stringify(project) })} />
            <p role="status" className="text-sm text-soft">{message}</p>
          </div>

          <div className={`flex flex-wrap items-end justify-between gap-x-10 gap-y-5 ${fresh ? 'py-8' : 'py-5'}`}>
            <div>
              <p className={`font-extrabold tracking-tight text-balance ${fresh ? 'text-4xl sm:text-5xl xl:text-6xl' : 'text-2xl'}`}>Show it one record. Get a working API.</p>
              {fresh && <p className="mt-4 max-w-2xl text-lg leading-relaxed text-soft">Change the record on the left and every endpoint follows. Send requests on the right. When it feels real, take the server with you.</p>}
            </div>
            <button type="button" className="btn btn-main min-h-12 px-6 text-base font-bold" disabled={!project.endpoints.length} onClick={downloadServer}>Download server</button>
          </div>

          <div className="grid items-start gap-4 lg:grid-cols-2 xl:grid-cols-[1fr_1.05fr_1.15fr]">
            <section className="panel min-w-0" aria-label="Data">
              <div className="flex flex-wrap gap-1.5 border-b border-line p-3">
                {project.resources.map((r) => (
                  <button key={r.name} type="button" aria-pressed={r === resource} onClick={() => choose(r)} className="min-h-9 rounded-md px-3 text-sm font-semibold text-soft hover:text-ink aria-pressed:bg-ink aria-pressed:text-bg">{r.name}</button>
                ))}
                <button type="button" className="btn" disabled={names.length >= 20} onClick={addResource}>Add data</button>
              </div>
              {resource ? (
                <>
                  <div className="flex flex-wrap items-start gap-x-4 gap-y-2 p-3">
                    <div className="min-w-32 flex-1"><CheckedInput label="Name of this data" value={resource.name} check={(v) => nameProblem(v, names.filter((n) => n !== resource.name))} onChange={(v) => (edit(renameResource(project, resource.name, v)), setChosen(v))} /></div>
                    <div role="group" aria-label="Edit as" className="flex">
                      {(['record', 'fields'] as const).map((s) => <button key={s} type="button" aria-pressed={side === s} onClick={() => setSide(s)} className="min-h-9 rounded-md px-3 text-sm font-medium text-soft hover:text-ink aria-pressed:bg-sunk aria-pressed:text-ink">{s === 'record' ? 'One record' : 'Fields'}</button>)}
                    </div>
                  </div>
                  {side === 'record' ? (
                    <Editor bare value={draft} onChange={onRecord} label="Example record" language="json" className="h-72 border-y border-line" placeholder='Paste one record, such as {"name": "Oak shelf"}' />
                  ) : (
                    <div className="max-h-[30rem] overflow-auto border-y border-line px-3 pb-3"><FieldTable resource={resource} others={names.filter((n) => n !== resource.name)} onChange={onFields} /></div>
                  )}
                  <div className="space-y-3 p-3 text-sm">
                    {recordError && side === 'record' && <Note tone="bad">{recordError}</Note>}
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                      <label className="flex items-center gap-2">Records <input type="number" min={0} max={500} className="field w-20" value={resource.count} onChange={(e) => setResource({ ...resource, count: Math.min(500, Math.max(0, Math.round(Number(e.target.value)) || 0)) })} /></label>
                      <label className="flex min-h-9 items-center gap-2"><input type="checkbox" className="size-4 accent-(--accent)" checked={resource.envelope} onChange={(e) => setResource({ ...resource, envelope: e.target.checked })} /> Wrap lists with page info</label>
                    </div>
                    <button type="button" className="btn" onClick={removeResource}>Remove {resource.name}</button>
                  </div>
                </>
              ) : <p className="p-4 text-soft">Add some data to get endpoints for it.</p>}
            </section>

            <section className="panel min-w-0" aria-label="Endpoints">
              <div className="flex min-h-14 items-center justify-between gap-2 border-b border-line px-4">
                <h2 className="font-bold">{project.endpoints.length} endpoints</h2>
                <button type="button" className="btn" disabled={project.endpoints.length >= 200} onClick={addEndpoint}>Add endpoint</button>
              </div>
              <ul className="divide-y divide-line">
                {project.endpoints.map((e) => {
                  const on = hit.id === e.id
                  const notes = [e.status >= 400 && `Always ${e.status}`, e.delay > 0 && `${e.delay} ms`, e.fail > 0 && `${e.fail}% fail`].filter(Boolean).join(', ')
                  return (
                    <li key={e.id}>
                      <div className={`relative flex items-center gap-1 overflow-hidden m-${e.method}`} style={{ '--hit': 'currentColor' } as React.CSSProperties}>
                        {on && <span key={hit.n} className="sweep" />}
                        <button type="button" title="Send a request" onClick={() => tryEndpoint(e)} className="flex min-h-11 min-w-0 flex-1 items-center gap-3 pl-4 text-left -outline-offset-2 hover:bg-sunk">
                          <span key={on ? hit.n : 0} aria-hidden="true" className={`lamp ${on ? 'lamp-hit' : ''}`} />
                          <span className="w-16 shrink-0 font-mono text-sm font-bold">{e.method}</span>
                          <span className="min-w-0 truncate font-mono text-sm text-ink">{e.path}</span>
                          {notes && <span className="ml-auto shrink-0 pr-1 text-sm text-soft">{notes}</span>}
                        </button>
                        <button type="button" aria-expanded={open === e.id} aria-label={`Settings for ${e.method} ${e.path}`} onClick={() => setOpen(open === e.id ? null : e.id)} className="min-h-11 px-4 text-sm text-soft -outline-offset-2 hover:text-ink">{open === e.id ? 'Close' : 'Edit'}</button>
                      </div>
                      {open === e.id && <EndpointSettings e={e} onChange={setEndpoint} onRemove={() => edit({ ...project, endpoints: project.endpoints.filter((x) => x.id !== e.id) })} />}
                    </li>
                  )
                })}
                {!project.endpoints.length && <li className="p-4 text-soft">Nothing here yet. Add data or an endpoint.</li>}
              </ul>
            </section>

            <section className="panel min-w-0 lg:col-span-2 xl:col-span-1" aria-label="Try it">
              <form className="flex flex-wrap gap-2 border-b border-line p-3" onSubmit={(e) => (e.preventDefault(), send(call))}>
                <select className="field font-semibold" aria-label="Method" value={call.method} onChange={(e) => setCall({ ...call, method: e.target.value })}>{METHODS.map((m) => <option key={m}>{m}</option>)}</select>
                <input className="field min-w-0 flex-1 basis-40 font-mono" aria-label="Request path" value={call.url} spellCheck={false} autoComplete="off" autoCapitalize="off" onChange={(e) => setCall({ ...call, url: e.target.value })} />
                <button type="submit" className="btn btn-main min-w-20">Send</button>
              </form>
              {call.method !== 'GET' && call.method !== 'DELETE' && (
                <textarea aria-label="Request body" className="block h-28 w-full resize-y border-b border-line bg-transparent p-3 font-mono text-[13px] leading-relaxed -outline-offset-2" spellCheck={false} value={call.body} placeholder='{"name": "value"}' onChange={(e) => setCall({ ...call, body: e.target.value })} />
              )}
              <div className="flex min-h-12 items-center justify-between gap-3 px-4 text-sm" role="status">
                {waiting ? <span className="text-soft">Waiting on purpose…</span> : reply ? (
                  <span key={reply.n} className="arrive flex items-baseline gap-3"><strong className={`text-lg ${reply.status < 400 ? 'text-good' : 'text-bad'}`}>{reply.status}</strong>{reply.headers['X-Total-Count'] && <span className="text-soft">{reply.headers['X-Total-Count']} in total</span>}{reply.headers.Location && <span className="font-mono text-soft">{reply.headers.Location}</span>}</span>
                ) : <span className="text-soft">Choose an endpoint or press Send.</span>}
                {touring && <span className="text-soft">Demo running. Click anywhere to take over.</span>}
              </div>
              <Editor bare value={reply?.body || (reply ? 'No content' : '')} label="Response" language={reply?.body ? 'json' : 'text'} className="h-72 border-y border-line" />
              <div className="flex items-center justify-between gap-2 px-4 pt-3">
                <h2 className="text-sm font-bold">Recent requests</h2>
                <button type="button" className="btn" onClick={() => (mock.reset(), setLog([]), setReply(null))}>Reset data</button>
              </div>
              <ul className="h-40 overflow-auto px-2 py-2">
                {log.map((l) => (
                  <li key={l.n}>
                    <button type="button" onClick={() => send({ method: l.method, url: l.url, body: l.body })} className="arrive flex w-full items-center gap-3 rounded px-2 py-1 text-left font-mono text-[13px] -outline-offset-2 hover:bg-sunk">
                      <span className={`w-14 shrink-0 font-bold m-${l.method}`}>{l.method}</span><span className="min-w-0 flex-1 truncate">{l.url}</span><span className={l.status < 400 ? 'text-good' : 'text-bad'}>{l.status}</span>
                    </button>
                  </li>
                ))}
                {!log.length && <li className="px-2 py-1 text-sm text-soft">Requests you send are listed here.</li>}
              </ul>
            </section>
          </div>
        </div>
        {thanks.open && <Thanks title="Your server is ready to run" name="Mock API Generator" onClose={thanks.close} />}
      </section>
      <Below path={project.endpoints.find((e) => e.action === 'list')?.path ?? '/orders'} />
    </Shell>
  )
}

function Below({ path }: { path: string }) {
  const command = `node ${FILE}`
  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6">
      <section className="grid items-center gap-x-16 gap-y-8 pt-20 lg:grid-cols-[1fr_1.1fr]">
        <div>
          <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">One file. Nothing to install.</h2>
          <p className="mt-4 max-w-lg text-lg leading-relaxed text-soft">
            The download is a single readable script that needs only Node.js 20 or later. It runs the same engine as this page, so it answers the way you just saw. Point your app at it and keep building.
          </p>
          <div className="mt-5"><CopyButton text={command} label="Copy start command" /></div>
        </div>
        <pre className="board overflow-x-auto rounded-xl p-6 font-mono text-sm leading-loose shadow-xl"><span className="text-soft">$ </span>{command}{'\n'}<span className="text-soft">Running at </span>http://localhost:4000{'\n\n'}<span className="text-good">200</span>  <span className="m-GET">GET</span>    {path}?limit=5{'\n'}<span className="text-good">201</span>  <span className="m-POST">POST</span>   {path}{'\n'}<span className="text-bad">404</span>  <span className="m-GET">GET</span>    {path}/9999</pre>
      </section>
      <div className="prose-tool mt-20 max-w-2xl">
        <h2>What you get for each kind of data</h2>
        <p>Paste one record and six endpoints appear: list, create, read, replace, update and delete. They remember changes, so a record you create shows up in the list until the server restarts or you reset it.</p>
        <h2>Dummy data that looks real</h2>
        <p>Set up the fake API online, in this page, by pasting one record. It writes the dummy records for you, from names and prices to dates, so the screen you are building looks the way it will with real customers.</p>
        <h2>Lists you can search and page through</h2>
        <ul>
          <li><code>?limit=10&amp;page=2</code> returns one page. The <code>X-Total-Count</code> header holds the full count.</li>
          <li><code>?sort=total</code> sorts, and <code>?sort=-total</code> reverses it.</li>
          <li><code>?status=paid</code> filters by any field, and <code>?q=lamp</code> searches all of them.</li>
        </ul>
        <h2>Data that makes sense</h2>
        <p>Field names and values decide what is made up. A <code>price</code> gets prices, a <code>dueDate</code> gets future dates, and a person's email matches their name. A field like <code>customerId</code> points at a customer that exists. Change any of it under Fields.</p>
        <h2>Testing when things go wrong</h2>
        <p>Choose Edit on an endpoint to make it slow, return an error every time, or fail for a share of requests. That lets you check loading states, retries and error messages before a real server misbehaves.</p>
        <h2>Running the server</h2>
        <p>Start it with <code>{command}</code>. It listens on port 4000 and only accepts requests from your own computer unless you set <code>HOST=0.0.0.0</code>. Any website may call it (CORS is open), so keep real data out of it. It is made for development, not production.</p>
        <h2>Where your API is kept</h2>
        <p>In this browser only. Save it as a project file to keep a copy or put it in your repository.</p>
      </div>
    </div>
  )
}
