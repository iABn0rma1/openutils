import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { ToolPage } from '../../components/Layout'
import { CopyButton, markUsed, Note, ShareButton } from '../../components/ui'
import { download } from '../../lib/download'
import { useTour } from '../../lib/hooks'
import { openTool, readShare } from '../../lib/share'
import { toolById } from '../../site'
import { CLOUDS, FAMILIES, lacks, PART_IDS, PARTS, serviceName, type Cloud, type Family, type PartId } from './catalog'
import { LICENCE, official, SOURCE } from './official'
import { Drawing, FONT, Icon, PAPERS, type State } from './Drawing'
import { blank, bounds, connect, freeSpot, freshId, GRID, H, impact, inside, isFull, nameOf, readDiagram, remove, snap, toMermaid, W, type Box, type Diagram, type Item, type Line, type Zone } from './model'
import { toPng, toSvg } from './picture'
import { STARTERS } from './starters'

const STORE = 'openutils:diagram'
const HISTORY = 100
/** What the demo does, one step at a time. The last step puts everything back. */
const DEMO: { cloud: Cloud | null; down: string }[] = [{ cloud: 'gcp', down: '' }, { cloud: 'azure', down: '' }, { cloud: null, down: 'db' }, { cloud: null, down: '' }]

/** Room around the diagram, with more below it for the zoom buttons. */
const padded = (b: Box): Box => ({ x: b.x - 40, y: b.y - 35, w: b.w + 80, h: b.h + 105 })
const names = (list: string[]) => (list.length > 4 ? `${list.slice(0, 3).join(', ')} and ${list.length - 3} more` : list.join(', ').replace(/, ([^,]*)$/, ' and $1'))
const cloudName = (c: Cloud) => CLOUDS.find(([id]) => id === c)![1]

interface Past { doc: Diagram; past: Diagram[]; future: Diagram[]; key: string }

type Gesture =
  | { kind: 'pan'; x: number; y: number; moved: boolean }
  | { kind: 'move' | 'resize'; id: string; key: string; x: number; y: number; start: Diagram }
  | { kind: 'connect'; id: string; moved: boolean; sx: number; sy: number }

export default function ArchitectureBuilder() {
  const [state, setState] = useState<Past>({ doc: STARTERS[0], past: [], future: [], key: '' })
  const { doc } = state
  const [selected, setSelected] = useState('')
  const [failing, setFailing] = useState(false)
  const [view, setView] = useState<Box>(() => padded(bounds(STARTERS[0])))
  // New parts match the diagram. In a mixed or empty one, they use the cloud chosen last.
  const [chosen, setCloud] = useState<Cloud>('aws')
  const shared = doc.items.every((i) => i.cloud === doc.items[0].cloud) ? doc.items[0]?.cloud : undefined
  const cloud = shared ?? chosen
  const [traffic, setTraffic] = useState(false)
  const [linking, setLinking] = useState<{ from: string; x: number; y: number } | null>(null)
  const [ghost, setGhost] = useState<{ part: PartId; x: number; y: number } | null>(null)
  const [opening, setOpening] = useState(true)
  const [search, setSearch] = useState('')
  const [message, setMessage] = useState<{ tone: 'good' | 'bad'; text: string } | null>(null)
  const [demo, setDemo] = useState(DEMO.at(-1)!)
  const svg = useRef<SVGSVGElement>(null)
  const gesture = useRef<Gesture | null>(null)
  const gestures = useRef(0)

  // Editing. Changes with the same key, such as one drag or typing in one field, undo together.
  const latest = useRef(doc)
  latest.current = doc
  const unsaved = useRef(false)
  const edit = (next: Diagram, key = '') => {
    if (next === latest.current) return
    latest.current = next
    unsaved.current = true
    setState((s) => ({ doc: next, past: key && key === s.key ? s.past : [...s.past, s.doc].slice(-HISTORY), future: [], key }))
  }
  const travel = useCallback((back: boolean) => {
    unsaved.current = true
    setState((s) => {
      const from = back ? s.past : s.future
      const doc = from.at(-1)
      if (!doc) return s
      return back ? { doc, past: s.past.slice(0, -1), future: [...s.future, s.doc], key: '' } : { doc, past: [...s.past, s.doc], future: s.future.slice(0, -1), key: '' }
    })
  }, [])

  const flush = useCallback(() => {
    if (!unsaved.current) return
    try {
      localStorage.setItem(STORE, JSON.stringify(latest.current))
      unsaved.current = false
    } catch {
      setMessage({ tone: 'bad', text: 'This browser did not save your changes. Save the diagram as a file before you close the page.' })
    }
  }, [])
  useEffect(() => {
    const t = setTimeout(flush, 300)
    return () => clearTimeout(t)
  }, [doc, flush])

  /** Shows the whole diagram, or its left side when the whole would be too small to read. */
  const fit = useCallback((d: Diagram) => {
    const b = padded(bounds(d))
    const el = svg.current
    const least = 0.55
    if (el && el.clientWidth / b.w < least && el.clientWidth < 700) setView({ x: b.x, y: b.y - Math.max(0, el.clientHeight / least - b.h) / 2, w: el.clientWidth / least, h: el.clientHeight / least })
    else setView(b)
  }, [])
  const zoom = useCallback((by: number, center?: { x: number; y: number }) => setView((v) => {
    const k = Math.min(20_000 / v.w, Math.max(150 / v.w, by))
    const c = center ?? { x: v.x + v.w / 2, y: v.y + v.h / 2 }
    return { x: c.x - (c.x - v.x) * k, y: c.y - (c.y - v.y) * k, w: v.w * k, h: v.h * k }
  }), [])

  useEffect(() => {
    const t = setTimeout(() => setOpening(false), 2000)
    return () => clearTimeout(t)
  }, [])
  const tour = useTour(DEMO.length, 3000, (i) => setDemo(DEMO[i]))

  const open = (d: Diagram) => {
    edit(d)
    setSelected('')
    setFailing(false)
    setCloud(d.items[0]?.cloud ?? cloud)
    fit(d)
  }
  useEffect(() => {
    const parse = (s: string | null | undefined) => {
      try {
        return s ? readDiagram(JSON.parse(s)) : null
      } catch {
        return null
      }
    }
    let kept: Diagram | null = null
    try {
      kept = parse(localStorage.getItem(STORE))
    } catch {
      /* Storage is blocked: start with the example. */
    }
    const sent = parse(readShare(['diagram'] as const)?.diagram)
    if (kept) {
      latest.current = kept
      setState({ doc: kept, past: [], future: [], key: '' })
      setCloud(kept.items[0]?.cloud ?? 'any')
    }
    if (sent) {
      open(sent)
      // Reloading must not undo later changes. The diagram that was here is one undo away.
      if (location.hash) history.replaceState(null, '', location.pathname)
    } else {
      fit(latest.current)
      if (!kept) tour.start()
    }
    setTraffic(!matchMedia('(prefers-reduced-motion: reduce)').matches)

    const keys = (e: globalThis.KeyboardEvent) => {
      if ((e.target as Element).closest?.('input, select, textarea') || !(e.ctrlKey || e.metaKey) || e.altKey) return
      const k = e.key.toLowerCase()
      if (k !== 'z' && k !== 'y') return
      e.preventDefault()
      travel(k === 'z' && !e.shiftKey)
    }
    // Trackpad pinches arrive as a wheel with Ctrl held. A plain wheel keeps scrolling the page.
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return
      e.preventDefault()
      zoom(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.008), point(e))
    }
    const el = svg.current!
    window.addEventListener('keydown', keys)
    window.addEventListener('pagehide', flush)
    el.addEventListener('wheel', wheel, { passive: false })
    return () => {
      window.removeEventListener('keydown', keys)
      window.removeEventListener('pagehide', flush)
      el.removeEventListener('wheel', wheel)
      flush()
    }
  }, [])

  const point = (e: { clientX: number; clientY: number }) => {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.current!.getScreenCTM()!.inverse())
    return { x: p.x, y: p.y }
  }
  const itemAt = (p: { x: number; y: number }) => latest.current.items.findLast((i) => p.x >= i.x - 8 && p.x <= i.x + W + 8 && p.y >= i.y - 8 && p.y <= i.y + H + 8)

  const pick = (id: string) => {
    if (id !== selected) setFailing(false)
    setSelected(id)
  }
  const join = (from: string, to: string) => {
    const next = connect(latest.current, from, to)
    if (next !== latest.current) edit(next)
    setLinking(null)
  }

  const grab = (e: PointerEvent, id: string, how: 'move' | 'connect' | 'resize') => {
    if (e.button) return
    e.stopPropagation()
    const p = point(e)
    if (linking && how === 'move') return latest.current.items.some((i) => i.id === id) ? join(linking.from, id) : setLinking(null)
    pick(id)
    svg.current!.setPointerCapture(e.pointerId)
    if (how === 'connect') {
      gesture.current = { kind: 'connect', id, moved: false, sx: e.clientX, sy: e.clientY }
      setLinking({ from: id, ...p })
    } else gesture.current = { kind: how, id, key: `drag ${++gestures.current}`, ...p, start: latest.current }
  }
  const move = (e: PointerEvent) => {
    const p = point(e)
    const g = gesture.current
    if (!g) return linking && setLinking({ ...linking, ...p })
    if (g.kind === 'pan') {
      g.moved = true
      return setView((v) => ({ ...v, x: v.x + g.x - p.x, y: v.y + g.y - p.y }))
    }
    if (g.kind === 'connect') {
      if (Math.hypot(e.clientX - g.sx, e.clientY - g.sy) > 6) g.moved = true
      return setLinking({ from: g.id, ...p })
    }
    const [dx, dy] = [snap(p.x - g.x), snap(p.y - g.y)]
    if (!dx && !dy && latest.current === g.start) return
    edit(g.kind === 'resize' ? resize(g.start, g.id, dx, dy) : shift(g.start, g.id, dx, dy), g.key)
  }
  const drop = (e: PointerEvent) => {
    const g = gesture.current
    gesture.current = null
    if (g?.kind === 'pan' && !g.moved) (pick(''), setLinking(null))
    // A drag ends on its target. A plain click on the arrow waits for a click on the target.
    if (g?.kind === 'connect' && g.moved) {
      const to = e.type === 'pointerup' && itemAt(point(e))
      if (to) join(g.id, to.id)
      else setLinking(null)
    }
  }

  const add = (part: PartId, at?: { x: number; y: number }) => {
    const d = latest.current
    if (isFull(d, 'items')) return setMessage({ tone: 'bad', text: 'This diagram is full. Split it into two, which will also be easier to read.' })
    const near = d.items.find((i) => i.id === selected)
    const spot = at ? { x: snap(at.x - W / 2), y: snap(at.y - H / 2) } : freeSpot(d, near ? near.x + W + 80 : view.x + view.w / 2 - W / 2, near ? near.y : view.y + view.h / 2 - H / 2)
    const id = freshId(d, 'n')
    edit({ ...d, items: [...d.items, { id, part, cloud, name: '', ...spot }] })
    pick(id)
    // Bring it into view if it landed outside.
    if (!at) setView((v) => (spot.x + W > v.x + v.w || spot.x < v.x || spot.y < v.y || spot.y + H > v.y + v.h ? { ...v, x: spot.x + W / 2 - v.w / 2, y: spot.y + H / 2 - v.h / 2 } : v))
  }
  const addZone = () => {
    const d = latest.current
    if (isFull(d, 'zones')) return
    const near = d.items.find((i) => i.id === selected)
    const id = freshId(d, 'z')
    const box = near ? { x: near.x - 30, y: near.y - 45, w: W + 60, h: H + 75 } : { x: snap(view.x + view.w / 2 - 200), y: snap(view.y + view.h / 2 - 110), w: 400, h: 220 }
    edit({ ...d, zones: [...d.zones, { id, name: 'New zone', ...box }] })
    pick(id)
  }
  /** Dragging from the list with a mouse. On touch screens a tap adds the part instead, so the list can scroll. */
  const lift = (e: PointerEvent, part: PartId) => {
    if (e.pointerType !== 'mouse' || e.button) return
    const [sx, sy] = [e.clientX, e.clientY]
    let dragging = false
    const go = (m: globalThis.PointerEvent) => {
      dragging ||= Math.hypot(m.clientX - sx, m.clientY - sy) > 6
      if (dragging) setGhost({ part, x: m.clientX, y: m.clientY })
    }
    const end = (m: globalThis.PointerEvent) => {
      window.removeEventListener('pointermove', go)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      setGhost(null)
      const r = svg.current?.getBoundingClientRect()
      if (dragging && m.type === 'pointerup' && r && m.clientX > r.left && m.clientX < r.right && m.clientY > r.top && m.clientY < r.bottom) add(part, point(m))
    }
    window.addEventListener('pointermove', go)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
  }

  const erase = (id: string) => (edit(remove(latest.current, id)), pick(''))
  const onKey = (e: KeyboardEvent, id: string) => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
    if (step) {
      e.preventDefault()
      const [dx, dy] = step.map((n) => n * GRID)
      edit(e.shiftKey ? resize(latest.current, id, dx, dy) : shift(latest.current, id, dx, dy), `nudge ${id}`)
    } else if (e.key === 'Delete' || e.key === 'Backspace') (e.preventDefault(), erase(id))
    else if (e.key === 'Escape') (pick(''), setLinking(null))
    else if ((e.key === 'Enter' || e.key === ' ') && linking) (e.preventDefault(), latest.current.items.some((i) => i.id === id) && join(linking.from, id))
  }

  const setAll = (c: Cloud) => {
    setCloud(c)
    if (doc.items.some((i) => i.cloud !== c)) edit({ ...doc, items: doc.items.map((i) => ({ ...i, cloud: c })) })
  }
  const load = async (file: File | undefined) => {
    if (!file) return
    try {
      const d = readDiagram(JSON.parse(await file.text()))
      if (!d) return setMessage({ tone: 'bad', text: `${file.name} is not a diagram. Choose a JSON file saved from this page.` })
      open(d)
      setMessage({ tone: 'good', text: `Opened ${d.title}. Undo brings back the diagram that was here.` })
    } catch {
      setMessage({ tone: 'bad', text: `${file.name} is not a JSON file this page can read.` })
    }
  }
  const save = async (kind: 'png' | 'svg' | 'json') => {
    const name = doc.title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '') || 'diagram'
    try {
      if (kind === 'json') download(`${name}.json`, JSON.stringify(doc, null, 2), 'application/json')
      else if (kind === 'svg') download(`${name}.svg`, (await toSvg(svg.current!, doc)).text, 'image/svg+xml')
      else download(`${name}.png`, await toPng(svg.current!, doc))
      markUsed()
    } catch {
      setMessage({ tone: 'bad', text: 'The picture could not be made in this browser. Save it as SVG instead.' })
    }
  }

  const down = tour.on ? demo.down : failing ? selected : ''
  const harm = useMemo(() => (down && doc.items.some((i) => i.id === down) ? impact(doc, down) : null), [doc, down])
  const states = useMemo(() => harm && new Map<string, State>([[down, 'down'], ...[...harm.hit].map((id) => [id, 'hit'] as const), ...[...harm.quiet].map((id) => [id, 'quiet'] as const)]), [harm, down])
  const label = (id: string) => nameOf(doc.items.find((i) => i.id === id)!)
  const seen = tour.on && demo.cloud ? demo.cloud : null
  const pressed = seen ?? (doc.items.length ? shared : cloud)
  const unmatched = pressed ? [...new Set(doc.items.filter((i) => lacks(i.part, pressed)).map((i) => PARTS[i.part].any))] : []

  const item = doc.items.find((i) => i.id === selected)
  const line = doc.lines.find((l) => l.id === selected)
  const zone = doc.zones.find((z) => z.id === selected)
  const patch = (list: 'items' | 'lines' | 'zones', change: Partial<Item> | Partial<Line> | Partial<Zone>, key = '') =>
    edit({ ...doc, [list]: (doc[list] as { id: string }[]).map((x) => (x.id === selected ? { ...x, ...change } : x)) }, key && `${key} ${selected}`)
  const from = linking && doc.items.find((i) => i.id === linking.from)
  const c = PAPERS[doc.paper]
  const q = search.trim().toLowerCase()
  const found = PART_IDS.filter((p) => [serviceName(p, cloud), PARTS[p].any, serviceName(p, 'aws'), serviceName(p, 'gcp'), serviceName(p, 'azure')].join(' ').toLowerCase().includes(q))

  return (
    <ToolPage id="arch" headline="Draw the system. Then knock a piece out." demo={tour.on} docs={<Docs />}>
      <section className="panel" aria-label="Diagram">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line px-3 py-2">
          <input aria-label="Diagram title" className="min-h-10 min-w-0 flex-1 basis-40 rounded bg-transparent px-1 text-lg font-bold" value={doc.title} maxLength={80} onChange={(e) => edit({ ...doc, title: e.target.value }, 'title')} />
          <div role="group" aria-label="Cloud" className="flex max-w-full overflow-x-auto rounded-md border border-line p-0.5">
            {CLOUDS.map(([id, name]) => (
              <button key={id} type="button" aria-pressed={pressed === id} onClick={() => setAll(id)} className="min-h-9 rounded px-3 text-sm font-semibold whitespace-nowrap text-soft -outline-offset-2 hover:text-ink aria-pressed:bg-accent aria-pressed:text-on-accent">{name}</button>
            ))}
          </div>
          <div className="flex gap-2">
            <button type="button" className="btn" disabled={!state.past.length} onClick={() => travel(true)}>Undo</button>
            <button type="button" className="btn" disabled={!state.future.length} onClick={() => travel(false)}>Redo</button>
          </div>
          <button type="button" className="btn btn-main" disabled={!doc.items.length} onClick={() => void save('png')}>Save picture</button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[15.5rem_1fr]">
          <div className="border-line max-lg:order-last max-lg:border-t lg:border-r">
            <div className="p-3"><input type="search" aria-label="Find a part" placeholder="Find a part, such as Lambda" className="field w-full" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
            <div className="h-72 overflow-y-auto pb-2 lg:h-[27rem]">
              {(Object.keys(FAMILIES) as Family[]).map((f) => {
                const mine = found.filter((p) => PARTS[p].family === f)
                return mine.length > 0 && (
                  <div key={f} className="pb-2">
                    <h2 className="px-3 py-1 text-sm text-soft">{FAMILIES[f].name}</h2>
                    {mine.map((p) => (
                      <button key={p} type="button" title={PARTS[p].any} aria-label={`Add ${serviceName(p, cloud)}`} onPointerDown={(e) => lift(e, p)} onClick={() => add(p)} className="flex min-h-10 w-full items-center gap-2.5 px-3 py-1 text-left text-sm font-medium -outline-offset-2 hover:bg-wash">
                        <Icon part={p} cloud={cloud} size={28} />
                        {serviceName(p, cloud)}
                      </button>
                    ))}
                  </div>
                )
              })}
              {!found.length && <p className="px-3 text-sm text-soft">No part matches that. Add a plain Server and type your own name.</p>}
            </div>
            <div className="border-t border-line p-3"><button type="button" className="btn w-full" onClick={addZone}>Add a zone</button></div>
          </div>

          <div className="min-w-0">
            <div className="relative">
              <svg
                ref={svg} viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`} fontFamily={FONT} role="group" aria-label={`Canvas: ${doc.title}`}
                className="arch-canvas block h-[26rem] w-full sm:h-[29rem]" data-linking={linking ? '' : undefined} data-opening={opening ? '' : undefined} style={{ background: c.paper }}
                onPointerDown={(e) => { if (!e.button) { e.currentTarget.setPointerCapture(e.pointerId); gesture.current = { kind: 'pan', ...point(e), moved: false } } }}
                onPointerMove={move} onPointerUp={drop} onPointerCancel={drop}
              >
                <defs data-ui=""><pattern id="arch-dots" width={GRID * 2} height={GRID * 2} patternUnits="userSpaceOnUse"><circle cx={1} cy={1} r={1} fill={c.edge} /></pattern></defs>
                {view.w < 3000 && <rect data-ui="" x={view.x - view.w * 2} y={view.y - view.h * 2} width={view.w * 5} height={view.h * 5} fill="url(#arch-dots)" fillOpacity={0.6} />}
                <Drawing d={doc} cloud={seen} selected={selected} states={states} traffic={traffic} onGrab={grab} onKey={onKey} onFocus={pick} />
                {from && linking && <path data-ui="" d={`M${from.x + W} ${from.y + H / 2}L${linking.x} ${linking.y}`} stroke="#ff5a36" strokeWidth={3} strokeDasharray="7 6" fill="none" pointerEvents="none" />}
              </svg>
              {!doc.items.length && !doc.zones.length && <p className="pointer-events-none absolute inset-0 grid place-items-center p-8 text-center text-xl font-bold" style={{ color: c.ink }}>Drag a part here, or click one to add it.</p>}
              <div className="absolute right-3 bottom-3 flex gap-1.5">
                <button type="button" className="btn" aria-pressed={traffic} onClick={() => setTraffic(!traffic)}>{traffic ? 'Stop traffic' : 'Run traffic'}</button>
                <button type="button" className="btn size-9 px-0 text-lg" aria-label="Zoom out" onClick={() => zoom(1.25)}>−</button>
                <button type="button" className="btn size-9 px-0 text-lg" aria-label="Zoom in" onClick={() => zoom(0.8)}>+</button>
                <button type="button" className="btn" onClick={() => setView(padded(bounds(doc)))}>Fit</button>
              </div>
            </div>

            <div className="min-h-32 border-t border-line p-3" role="region" aria-label="Selected part">
              {item ? (
                <div className="flex flex-wrap items-end gap-x-3 gap-y-2">
                  <Labeled text="Name"><input className="field w-44" value={item.name} maxLength={60} placeholder={serviceName(item.part, item.cloud)} onChange={(e) => patch('items', { name: e.target.value }, 'name')} /></Labeled>
                  <Labeled text="Part">
                    <select className="field w-44" value={item.part} onChange={(e) => patch('items', { part: e.target.value as PartId })}>
                      {(Object.keys(FAMILIES) as Family[]).map((f) => <optgroup key={f} label={FAMILIES[f].name}>{PART_IDS.filter((p) => PARTS[p].family === f).map((p) => <option key={p} value={p}>{serviceName(p, item.cloud)}</option>)}</optgroup>)}
                    </select>
                  </Labeled>
                  <Labeled text="Cloud"><select className="field" value={item.cloud} onChange={(e) => patch('items', { cloud: e.target.value as Cloud })}>{CLOUDS.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></Labeled>
                  <Labeled text="Connect to">
                    <select className="field w-40" value="" onChange={(e) => join(item.id, e.target.value)}>
                      <option value="" disabled>Choose a part</option>
                      {doc.items.filter((i) => i.id !== item.id && !doc.lines.some((l) => l.from === item.id && l.to === i.id)).map((i) => <option key={i.id} value={i.id}>{nameOf(i)}</option>)}
                    </select>
                  </Labeled>
                  <button type="button" className={`btn ${failing ? 'btn-main' : ''}`} aria-pressed={failing} onClick={() => setFailing(!failing)}>If this fails</button>
                  <button type="button" className="btn" onClick={() => { const id = freshId(doc, 'n'); if (isFull(doc, 'items')) return; edit({ ...doc, items: [...doc.items, { ...item, id, ...freeSpot(doc, item.x, item.y + H + 30) }] }); pick(id) }}>Duplicate</button>
                  <button type="button" className="btn" onClick={() => erase(item.id)}>Delete</button>
                </div>
              ) : line ? (
                <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
                  <Labeled text="Label"><input className="field w-52" value={line.label} maxLength={60} placeholder="What travels here" onChange={(e) => patch('lines', { label: e.target.value }, 'label')} /></Labeled>
                  <label className="flex min-h-9 items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-(--accent)" checked={line.dashed} onChange={(e) => patch('lines', { dashed: e.target.checked })} />Dashed, for work that happens later</label>
                  <button type="button" className="btn" disabled={doc.lines.some((l) => l.from === line.to && l.to === line.from)} onClick={() => patch('lines', { from: line.to, to: line.from })}>Turn around</button>
                  <button type="button" className="btn" onClick={() => erase(line.id)}>Delete</button>
                </div>
              ) : zone ? (
                <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
                  <Labeled text="Zone name"><input className="field w-52" value={zone.name} maxLength={60} onChange={(e) => patch('zones', { name: e.target.value }, 'zone')} /></Labeled>
                  <button type="button" className="btn" onClick={() => erase(zone.id)}>Delete zone</button>
                  <p className="min-h-9 content-center text-sm text-soft">Drag the corner to resize it. Everything inside moves with it.</p>
                </div>
              ) : (
                !harm && <p className="max-w-3xl text-sm leading-relaxed text-soft">
                  {linking ? 'Now click the part it should connect to.' : <>Click a part to rename it, connect it or see what happens when it fails. Drag the round arrow on its right side to draw a line.
                  {pressed && unmatched.length > 0 && ` ${cloudName(pressed)} has no close match for ${names(unmatched)}, so the plain name stays.`}</>}
                </p>
              )}
              {harm && (
                <p role="status" className="mt-2.5 max-w-3xl leading-relaxed first:mt-0">
                  <strong className="text-bad">If {label(down)} stops, </strong>
                  {harm.hit.size ? <>{names([...harm.hit].map(label))} may stop working, because {harm.hit.size === 1 ? 'it relies' : 'they rely'} on it.</> : 'nothing else in the diagram relies on it.'}
                  {harm.quiet.size > 0 && ` ${names([...harm.quiet].map(label))} would have nothing to do.`}
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <select aria-label="Start from" className="field font-medium" value="" onChange={(e) => open(e.target.value === 'blank' ? { ...blank(), paper: doc.paper } : STARTERS[Number(e.target.value)])}>
          <option value="" disabled>Start from an example</option>
          {STARTERS.map((s, i) => <option key={s.title} value={i}>{s.title}</option>)}
          <option value="blank">Empty canvas</option>
        </select>
        <button type="button" className="btn" onClick={() => edit({ ...doc, paper: doc.paper === 'light' ? 'dark' : 'light' })}>{doc.paper === 'light' ? 'Dark paper' : 'Light paper'}</button>
        <button type="button" className="btn" disabled={!doc.items.length} onClick={() => void save('svg')}>Save as SVG</button>
        <button type="button" className="btn" onClick={() => void save('json')}>Save as JSON</button>
        <label className="btn cursor-pointer focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-(--stage-ink)">
          Open JSON
          <input type="file" accept=".json,application/json" className="sr-only" onChange={(e) => { void load(e.target.files?.[0]); e.target.value = '' }} />
        </label>
        <CopyButton text={() => toMermaid(doc)} label="Copy as Mermaid" disabled={!doc.items.length} />
        <button type="button" className="btn" disabled={!doc.items.length} onClick={() => (flush(), openTool(toolById('markdown').path, { text: `# ${doc.title}\n\n\`\`\`mermaid\n${toMermaid(doc)}\n\`\`\`\n` }))}>Write about it in Markdown Studio</button>
        <ShareButton state={() => ({ diagram: JSON.stringify(doc) })} />
      </div>
      {(cloud === 'aws' || doc.items.some((i) => official(i.part, i.cloud))) && <p className="mt-3 text-sm text-(--stage-ink)"><a className="underline underline-offset-2" href={SOURCE} target="_blank" rel="noopener">AWS Architecture Icons</a> © Amazon Web Services, <a className="underline underline-offset-2" href={LICENCE} target="_blank" rel="noopener">CC BY-ND 2.0</a></p>}
      {message && <div className="mt-3"><Note tone={message.tone}>{message.text}</Note></div>}
      {ghost && <div className="pointer-events-none fixed z-50 flex -translate-1/2 items-center gap-2 rounded-lg bg-panel p-2 pr-4 text-sm font-bold shadow-2xl" style={{ left: ghost.x, top: ghost.y }}><Icon part={ghost.part} cloud={cloud} size={32} />{serviceName(ghost.part, cloud)}</div>}
    </ToolPage>
  )
}

/** Moves a part, or a zone with everything in it. Lines follow by themselves. */
function shift(d: Diagram, id: string, dx: number, dy: number): Diagram {
  const zone = d.zones.find((z) => z.id === id)
  const ids = new Set(zone ? [id, ...inside(d, zone).map((i) => i.id)] : [id])
  const go = <T extends { id: string; x: number; y: number }>(x: T): T => (ids.has(x.id) ? { ...x, x: x.x + dx, y: x.y + dy } : x)
  return { ...d, items: d.items.map(go), zones: d.zones.map(go) }
}

const resize = (d: Diagram, id: string, dw: number, dh: number): Diagram => ({ ...d, zones: d.zones.map((z) => (z.id === id ? { ...z, w: Math.max(120, z.w + dw), h: Math.max(80, z.h + dh) } : z)) })

const Labeled = ({ text, children }: { text: string; children: ReactNode }) => <label className="block"><span className="mb-1 block text-sm text-soft">{text}</span>{children}</label>

function Docs() {
  return (
    <>
      <h2>Drawing a diagram</h2>
      <ul>
        <li>Drag a part from the list, or click it to add it next to the one you selected.</li>
        <li>Drag the round arrow on a part to another part to connect them. You can also click the arrow, then the target.</li>
        <li>Drag the background to move around. Hold <code>Ctrl</code> or <code>⌘</code> and scroll to zoom.</li>
        <li>With the keyboard, use <code>Tab</code> to reach a part, the arrow keys to move it and <code>Delete</code> to remove it. "Connect to" draws the line. <code>Shift</code> and the arrow keys resize a zone.</li>
      </ul>
      <h2>What "If this fails" tells you</h2>
      <p>
        It follows the lines. A line means that one part calls another, so everything that leads to the failed part may stop working, and everything
        reached only through it has nothing to do. It cannot know about retries, second copies or saved answers, so treat it as a list of questions to ask.
        If a card says "Affected" and you expected it to survive, decide what should happen there.
      </p>
      <h2>Switching clouds</h2>
      <p>
        Every part knows its closest match on AWS, Google Cloud and Azure. Closest is not the same: limits, prices and features differ, and some parts have no close match.
        Use it to talk to people who know another cloud, not as a plan for moving to one.
      </p>
      <h2>Are these the official icons?</h2>
      <p>
        On AWS, yes. Amazon shares its <a href={SOURCE}>architecture icons</a> under <a href={LICENCE}>a license</a> that allows anyone to pass them on unchanged, with credit. If you publish
        an exported diagram, keep a credit such as "AWS Architecture Icons, CC BY-ND 2.0" near it.
      </p>
      <p>
        On Google Cloud and Azure, no. Google does not say whether other sites may host its icons, and Microsoft allows them in diagrams and documentation but not clearly in tools like this
        one. Those icons, and the plain ones, are drawn for this site and show what a part does. This site is not connected to Amazon, Google or Microsoft, and the service names belong to them.
      </p>
      <h2>Where is my diagram kept?</h2>
      <p>
        In this browser, on this device. Save it as JSON to keep a copy you can open again. A share link holds the whole diagram after the <code>#</code>, which browsers do not send to servers.
      </p>
      <h2>Using it for system design practice</h2>
      <p>
        In a system design interview, the diagram matters less than what you say when a part of it breaks. Draw your answer in this diagram maker, then take parts down one by one
        and explain what the user would see.
      </p>
      <h2>Diagrams people can read</h2>
      <ul>
        <li>Give parts the name your team uses. The service name is shown under it.</li>
        <li>Let requests run from left to right.</li>
        <li>Draw one story per diagram. If it needs more than about 15 parts, it is probably two.</li>
        <li>Use a dashed line for anything the user does not wait for.</li>
      </ul>
    </>
  )
}
