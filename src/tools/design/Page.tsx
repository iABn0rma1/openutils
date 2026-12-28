import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { Shell, Title } from '../../components/Layout'
import { Thanks, useThanks } from '../../components/Support'
import { ShareButton } from '../../components/ui'
import { readShare } from '../../lib/share'
import { toolById, type View } from '../../site'
import { inkOn, nearestReadable, STEPS } from './color'
import { ColorField, dragIn } from './controls'
import { gradientCss, look, readDesign, REACH, sortStops, starter, surprise, type Design, type Look } from './design'
import { CodePanel, ContrastPanel, CornersPanel, GradientPanel, PalettePanel, ShadowPanel, SvgPanel } from './Panels'
import './studio.css'
import { GUIDES } from './guides'
import { drawable, useSvg, type SvgState } from './useSvg'

const STORE = 'openutils:design'
const TOOLS = [['palette', 'Palette'], ['gradient', 'Gradient'], ['contrast', 'Contrast'], ['shadow', 'Shadow'], ['corners', 'Corners'], ['svg', 'SVG'], ['code', 'Get the code']] as const
type Tool = (typeof TOOLS)[number][0]

/** Looks that play on a first visit, so one glance shows how far a single color reaches. */
const TOUR: Design[] = [...([
  ['#2447f0', 'near', -14, 26, 8], ['#0f7a4f', 'third', 16, 18, 44], ['#f5b700', 'near', -20, 24, 0], ['#8b2fd6', 'near', 4, 30, 20],
] as const).map(([seed, scheme, x, y, all]): Design => ({ ...starter(), seed, scheme, shadow: { ...starter().shadow, x, y }, corners: { ...starter().corners, all } })), starter()]

/** Where a page about one job starts, so that each one shows its own job at a glance. */
const START: Record<string, () => Design> = {
  '/color-palette-generator': () => ({ ...starter(), seed: '#0f7a4f', scheme: 'third' }),
  '/css-gradient-generator': () => ({ ...starter(), seed: '#5b2be0', gradient: { kind: 'linear', angle: 120, blend: 'oklch', stops: [{ color: '#2b3bff', at: 0 }, { color: '#e0218a', at: 55 }, { color: '#ffb000', at: 100 }] } }),
  '/contrast-checker': () => ({ ...starter(), seed: '#1d4ed8' }),
  '/box-shadow-generator': () => ({ ...starter(), seed: '#8fa3c8', shadow: { ...starter().shadow, x: 18, y: 28, blur: 60 } }),
  '/border-radius-generator': () => ({ ...starter(), seed: '#f5b700', corners: { ...starter().corners, mode: 'blob' } }),
  '/svg-optimizer': () => ({ ...starter(), seed: '#19b5a5' }),
}

function vars(d: Design, l: Look): CSSProperties {
  const light = nearestReadable(d.seed, '#ffffff', 4.5)!
  const dark = nearestReadable(d.seed, '#1c2634', 4.5)!
  return {
    ...Object.fromEntries(l.brand.map((c, i) => [`--p${i}`, c])),
    ...Object.fromEntries(sortStops(l.gradient.stops).map((s, i) => [`--g${i}`, s.color])),
    '--s2': l.second[2], '--s4': l.second[4], '--seed': d.seed, '--on-seed': l.onBrand, '--card-text': l.text, '--card-surface': l.surface,
    '--stage-ink': l.inkReadable ? l.ink : l.text,
    '--accent-light': light, '--on-accent-light': inkOn(light).ink, '--accent-dark': dark, '--on-accent-dark': inkOn(dark).ink,
    background: gradientCss(l.gradient, l.gradient.blend, (_, i) => `var(--g${i})`),
  } as CSSProperties
}

export default function DesignToolkit({ view }: { view?: View }) {
  const [design, setDesign] = useState<Design>(START[view?.path ?? ''] ?? starter)
  const [tool, setTool] = useState<Tool>((view?.start as Tool) ?? 'palette')
  const [glide, setGlide] = useState(false)
  const [touring, setTouring] = useState(false)
  const [past, setPast] = useState<Design[]>([])
  const [message, setMessage] = useState('')
  const [over, setOver] = useState(false)
  const lastEdit = useRef(0)
  const save = useRef<Design | null>(null)
  const now = useRef(design)
  now.current = design
  const panel = useRef<HTMLDivElement>(null)
  const thanks = useThanks()
  const svg = useSvg()
  const l = look(design)

  const edit = useCallback((d: Design, smooth = false) => {
    // One drag is one step back, not hundreds.
    if (Date.now() - lastEdit.current > 600 || smooth) {
      const before = now.current
      setPast((p) => [...p, before].slice(-50))
    }
    lastEdit.current = Date.now()
    setTouring(false)
    setGlide(smooth)
    setDesign(d)
    save.current = d
  }, [])
  const set = (part: Partial<Design>, smooth?: boolean) => edit({ ...now.current, ...part }, smooth)
  const undo = () => {
    const d = past.at(-1)
    if (!d) return
    setPast(past.slice(0, -1))
    lastEdit.current = 0
    setGlide(true)
    setDesign(d)
    save.current = d
  }
  const choose = (t: Tool) => {
    setTool(t)
    if (t === 'svg') svg.start()
  }

  useEffect(() => {
    const load = (raw: string | null | undefined) => {
      try {
        return readDesign(JSON.parse(raw ?? 'null'))
      } catch {
        return null
      }
    }
    const given = readShare(['design', 'color', 'svg'] as const)
    let kept: Design | null = null
    try {
      kept = load(localStorage.getItem(STORE))
    } catch {
      /* Storage is blocked: start from the example. */
    }
    if (tool === 'svg') svg.start()
    if (given?.svg) {
      svg.setSource(given.svg)
      choose('svg')
    }
    const d = load(given?.design) ?? (given?.color ? readDesign({ ...(kept ?? starter()), seed: given.color, gradient: null, text: null, surface: null }) : null) ?? kept
    if (d) (setGlide(true), setDesign(d))
    else if (!view && !given?.svg && !matchMedia('(prefers-reduced-motion: reduce)').matches) setTouring(true)
    // Runs once, when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!touring) return
    let i = 0
    const timer = setInterval(() => {
      if (document.visibilityState === 'hidden') return
      setGlide(true)
      setDesign(TOUR[i++])
      if (i === TOUR.length) setTouring(false)
    }, 2200)
    const stop = () => setTouring(false)
    window.addEventListener('pointerdown', stop, true)
    window.addEventListener('keydown', stop, true)
    return () => {
      clearInterval(timer)
      window.removeEventListener('pointerdown', stop, true)
      window.removeEventListener('keydown', stop, true)
    }
  }, [touring])

  useEffect(() => {
    const write = () => {
      if (!save.current) return
      try {
        localStorage.setItem(STORE, JSON.stringify(save.current))
        save.current = null
        setMessage('')
      } catch {
        setMessage('Not saved. This browser is blocking storage, so copy a share link to keep this.')
      }
    }
    const t = setTimeout(write, 400)
    window.addEventListener('pagehide', write)
    return () => {
      clearTimeout(t)
      window.removeEventListener('pagehide', write)
    }
  }, [design])

  const props = { d: design, l, set }
  const readable = l.inkReadable
  return (
    <Shell current="design" view={view}>
      <section aria-label="Design Toolkit" className="studio" data-glide={glide || undefined} style={vars(design, l)}
        onDragOver={(e) => e.dataTransfer.types.includes('Files') && (e.preventDefault(), setOver(true))}
        onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOver(false)}
        onDrop={(e) => {
          if (!e.dataTransfer.files.length) return
          e.preventDefault()
          setOver(false)
          choose('svg')
          svg.open(e.dataTransfer.files[0])
        }}>
        <div className="border-b border-line bg-panel text-ink">
          <div className="mx-auto flex max-w-[100rem] flex-wrap items-center gap-2 px-4 py-2.5 sm:px-6">
            <Title page={view ?? toolById('design')} className="mr-3 text-lg tracking-tight" rest="max-lg:sr-only font-normal text-sm" />
            <button type="button" className="btn" onClick={() => edit(surprise(Math.random), true)}>Surprise me</button>
            <button type="button" className="btn" disabled={!past.length} onClick={undo}>Undo</button>
            <ShareButton state={() => ({ design: JSON.stringify(design) })} />
            <p role="status" className="text-sm text-soft">{over ? 'Drop an SVG to shrink it.' : touring ? 'Demo running. Click anywhere to take over.' : message}</p>
            <button type="button" className="btn btn-main ml-auto font-bold" onClick={() => (choose('code'), panel.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }))}>Get the code</button>
          </div>
        </div>

        <div className="mx-auto grid max-w-[100rem] grid-cols-1 gap-x-10 gap-y-8 px-4 py-8 sm:px-6 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_25rem]">
          <div className={`self-center ${view ? 'max-md:order-first' : ''} ${readable ? '' : 'rounded-xl p-6'}`} style={{ color: 'var(--stage-ink)', background: readable ? undefined : 'var(--card-surface)' }}>
            <p className="text-5xl leading-[1.02] font-extrabold tracking-tight text-balance sm:text-6xl md:text-5xl 2xl:text-6xl">{view?.headline ?? 'Pick one color. Get the whole look.'}</p>
            <p className="mt-5 max-w-md text-lg leading-relaxed">{view?.lead ?? 'This page is wearing it. Change the color, drag the lamp, then take the code.'}</p>
            {view?.start !== 'svg' && view?.start !== 'contrast' && <div className="mt-7 max-w-sm"><ColorField big label="Your color" value={design.seed} onChange={(seed) => set({ seed, gradient: null, text: null, surface: null })} /></div>}
          </div>
          {tool === 'svg' ? <Compare s={svg} /> : <Specimen d={design} l={l} onLight={(x, y) => set({ shadow: { ...now.current.shadow, x, y } })} />}
          <div ref={panel} className={`panel relative z-10 self-start text-ink shadow-xl md:col-span-2 xl:col-span-1 ${view ? 'max-md:order-first' : ''}`}>
            <div role="group" aria-label="Tools" className="grid grid-cols-4 gap-1 border-b border-line p-2">
              {TOOLS.map(([id, name]) => (
                <button key={id} type="button" aria-pressed={tool === id} onClick={() => choose(id)} className={`min-h-10 rounded-md px-1 text-sm font-semibold text-soft hover:bg-sunk hover:text-ink aria-pressed:bg-accent aria-pressed:text-on-accent ${id === 'code' ? 'col-span-2' : ''}`}>{name}</button>
              ))}
            </div>
            <div className="space-y-5 p-4 xl:h-[32rem] xl:overflow-y-auto">
              {tool === 'palette' && <PalettePanel {...props} />}
              {tool === 'gradient' && <GradientPanel {...props} />}
              {tool === 'contrast' && <ContrastPanel {...props} />}
              {tool === 'shadow' && <ShadowPanel {...props} />}
              {tool === 'corners' && <CornersPanel {...props} />}
              {tool === 'svg' && <SvgPanel s={svg} onTaken={thanks.show} />}
              {tool === 'code' && <CodePanel d={design} onTaken={thanks.show} />}
            </div>
          </div>
        </div>
        <Ribbon l={l} />
        {thanks.open && <Thanks title="Yours to use anywhere" name="Design Toolkit" onClose={thanks.close} />}
      </section>
      <Below view={view} />
    </Shell>
  )
}

/** A small, believable piece of interface that wears the whole design. */
function Specimen({ d, l, onLight }: { d: Design; l: Look; onLight: (x: number, y: number) => void }) {
  const room = useRef<HTMLDivElement>(null)
  const { x, y } = d.shadow
  const blob = d.corners.mode === 'blob'
  const keep = (v: number) => Math.round(Math.min(REACH, Math.max(-REACH, v)))
  const shape = { borderRadius: l.radius, boxShadow: l.shadow, cornerShape: d.corners.smooth ? 'squircle' : undefined } as CSSProperties
  return (
    <div ref={room} className="relative grid min-h-[31rem] place-items-center">
      <article aria-label="Preview" className="specimen w-[min(20rem,78%)] overflow-hidden" style={{ background: 'var(--card-surface)', color: 'var(--card-text)', ...(blob ? { borderRadius: 28 } : shape) }}>
        <div className={blob ? 'specimen m-6 mb-2 aspect-square overflow-hidden' : 'aspect-[16/10] overflow-hidden'} style={blob ? shape : undefined}>
          <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" className="block size-full" aria-hidden="true">
            <rect width="320" height="200" fill="var(--s4)" />
            <circle cx="222" cy="74" r="62" fill="var(--s2)" opacity=".45" />
            <circle cx="222" cy="74" r="38" fill="var(--p0)" />
            <path d="M0 112c40-14 70 12 110 0s70-14 110 0 70 10 100-2v90H0z" fill="var(--p5)" />
            <path d="M0 138c34 12 66-12 104 0s72 12 110 0 74-10 106 2v60H0z" fill="var(--p7)" />
            <path d="M0 166c40-12 76 10 112 0s70-12 108 0 68 8 100-2v36H0z" fill="var(--p9)" />
          </svg>
        </div>
        <div className="p-6">
          <h2 className="text-2xl font-extrabold tracking-tight">Night swim</h2>
          <p className="mt-1.5 leading-relaxed">Thursday at 21:00. Warm water, low lights, no lanes.</p>
          <div className="mt-5 flex items-center gap-4">
            <span className="px-5 py-2.5 font-bold" style={{ background: 'var(--seed)', color: 'var(--on-seed)', borderRadius: `${Math.min(blob ? 14 : d.corners.mode === 'each' ? Math.max(...d.corners.each) : d.corners.all, 22) / 1.5}px` }}>Save a place</span>
            <span className="text-sm font-semibold">6 left</span>
          </div>
        </div>
      </article>
      <button type="button" className="lamp-knob" aria-label={`Lamp. Shadow falls ${x} pixels sideways and ${y} pixels down. Use the arrow keys to move it.`} style={{ left: `${50 - x * 1.45}%`, top: `${50 - y * 1.5}%` }}
        onPointerDown={(e) => dragIn(e, room.current!, (fx, fy) => onLight(keep((0.5 - fx) * 100 / 1.45), keep((0.5 - fy) * 100 / 1.5)))}
        onKeyDown={(e) => {
          const by = { ArrowLeft: [2, 0], ArrowRight: [-2, 0], ArrowUp: [0, 2], ArrowDown: [0, -2] }[e.key]
          if (by) (e.preventDefault(), onLight(keep(x + by[0]), keep(y + by[1])))
        }} />
    </div>
  )
}

function useSvgUrl(svg: string) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    if (!svg) return setUrl('')
    const u = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [svg])
  return url
}

function Compare({ s }: { s: SvgState }) {
  const [at, setAt] = useState(50)
  const before = useSvgUrl(s.result ? drawable(s.source) : '')
  const after = useSvgUrl(s.result?.svg ?? '')
  return (
    <div className="self-center">
      <div className="checker relative aspect-square max-h-[30rem] w-full overflow-hidden rounded-xl shadow-2xl">
        {before && after ? (
          <>
            <img src={before} alt="Before" className="absolute inset-0 size-full object-contain p-8" style={{ clipPath: `inset(0 ${100 - at}% 0 0)` }} />
            <img src={after} alt="After" className="absolute inset-0 size-full object-contain p-8" style={{ clipPath: `inset(0 0 0 ${at}%)` }} />
            <div aria-hidden="true" className="absolute inset-y-0 w-0.5 bg-[#0d0d12]" style={{ left: `${at}%` }} />
            <p aria-hidden="true" className="absolute inset-x-3 top-3 flex justify-between text-sm font-bold text-white"><span className="rounded bg-[#0d0d12] px-2 py-1">Before</span><span className="rounded bg-[#0d0d12] px-2 py-1">After</span></p>
            <input type="range" min={0} max={100} value={at} onChange={(e) => setAt(Number(e.target.value))} aria-label="Compare before and after" className="absolute inset-0 size-full cursor-ew-resize opacity-0" />
          </>
        ) : <p className="absolute inset-0 grid place-items-center p-8 text-center font-semibold text-[#0d0d12]">{s.problem || !s.source.trim() ? 'Paste or drop an SVG to see it here.' : 'Working on it…'}</p>}
      </div>
    </div>
  )
}

function Ribbon({ l }: { l: Look }) {
  const [copied, setCopied] = useState(-1)
  useEffect(() => {
    if (copied < 0) return
    const t = setTimeout(() => setCopied(-1), 1400)
    return () => clearTimeout(t)
  }, [copied])
  return (
    <div className="flex h-24" role="group" aria-label="Your palette">
      {l.brand.map((c, i) => (
        <button key={i} type="button" aria-label={`Copy ${STEPS[i]}, ${c}`} className="swatch flex flex-col justify-end overflow-hidden p-1.5 text-left sm:p-3" style={{ background: `var(--p${i})`, color: inkOn(c).ink }}
          onClick={() => navigator.clipboard.writeText(c).then(() => setCopied(i), () => {})}>
          <span className="text-xs font-bold sm:text-sm">{copied === i ? 'Copied' : <>{STEPS[i]}{i === l.at && <span className="hidden font-medium lg:inline"> yours</span>}</>}</span>
          <span className="hidden font-mono text-xs md:block">{c}</span>
        </button>
      ))}
      <span role="status" className="sr-only">{copied >= 0 ? `Copied ${l.brand[copied]}` : ''}</span>
    </div>
  )
}

function Below({ view }: { view?: View }) {
  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6">
      <div className="prose-tool mt-20 max-w-2xl">
        {GUIDES[view?.path ?? ''] ?? <Docs />}
      </div>
    </div>
  )
}

function Docs() {
  return (
    <>
        <h2>Six design tools for developers, in one place</h2>
        <p>There is a color palette, a <a href="/css-gradient-generator">CSS gradient generator</a>, a <a href="/box-shadow-generator">box shadow generator</a>, a <a href="/border-radius-generator">border radius generator</a>, a <a href="/contrast-checker">contrast checker</a> and an <a href="/svg-optimizer">SVG optimizer</a>. The first five share one design, so changing your color changes all of them. Copy everything at once as CSS variables, a Tailwind theme or JSON.</p>
        <h2>How one color becomes a palette</h2>
        <p>The steps are worked out in OKLCH, a way of describing color in which equal steps look equal to people. Your exact color is always one of the eleven, marked “yours”. A second palette and a set of matching neutrals come with it.</p>
        <h2>Why the gradient does not go grey in the middle</h2>
        <p>Browsers normally mix colors in sRGB, which passes through dull tones between two strong colors. <strong>Vivid</strong> goes around the color wheel instead, and <strong>Even</strong> takes a straight, balanced path. The copied code includes a plain version for older browsers.</p>
        <h2>What the contrast numbers mean</h2>
        <p>They follow WCAG 2, the standard many accessibility laws point to. Body text needs 4.5 to 1. Large text (24 px, or 19 px bold), icons and controls need 3. Results are rounded down, so 4.499 never shows as a pass.</p>
        <h2>Why shadows have layers</h2>
        <p>A real shadow is sharp near the object and soft further away. A single CSS shadow cannot do that, so several are stacked. Set layers to 1 if you want one plain shadow with exactly the numbers shown.</p>
        <h2>Is the smaller SVG the same picture?</h2>
        <p>SVG files are shrunk with <a href="https://svgo.dev">SVGO</a> in your browser. The page then draws both versions and compares them pixel by pixel, so you know if something moved. Animations and hover effects are not part of that check.</p>
        <h2>Where your design is kept</h2>
        <p>In this browser only. A share link holds the design in the part after the <code>#</code>, which browsers do not send to servers. SVG files are never put in the link.</p>
    </>
  )
}
