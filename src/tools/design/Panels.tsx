import { useRef, useState } from 'react'
import { CopyButton, Note } from '../../components/ui'
import { bytes } from '../../lib/bytes'
import { download } from '../../lib/download'
import { between, contrast, formats, nearestReadable, ratioText, SCHEMES, STEPS, type Scheme } from './color'
import { Check, Choice, ColorField, dragIn, Slider } from './controls'
import { exportCode, gradientCss, radiusCss, REACH, sortStops, type Design, type Format, type Gradient, type Look } from './design'
import { dataUri, type SvgOptions } from './svg'
import type { SvgState } from './useSvg'

interface Props { d: Design; l: Look; set: (part: Partial<Design>, glide?: boolean) => void }

function Snippet({ code, label }: { code: string; label: string }) {
  return (
    <div className="rounded-lg bg-sunk">
      <pre className="max-h-40 overflow-auto p-3 font-mono text-[13px] leading-relaxed break-words whitespace-pre-wrap" tabIndex={0} aria-label="CSS">{code}</pre>
      <div className="px-3 pb-3"><CopyButton text={code} label={label} /></div>
    </div>
  )
}

function Strip({ name, colors }: { name: string; colors: string[] }) {
  const [copied, setCopied] = useState('')
  return (
    <div>
      <p className="mb-1.5 flex justify-between text-sm font-medium">{name} <span className="font-mono font-normal text-soft" role="status">{copied}</span></p>
      <div className="flex h-11 overflow-hidden rounded-md">
        {colors.map((c, i) => (
          <button key={i} type="button" title={c} aria-label={`Copy ${name.toLowerCase()} ${STEPS[i]}, ${c}`} className="flex-1 -outline-offset-4" style={{ background: c }}
            onClick={() => navigator.clipboard.writeText(c).then(() => setCopied(`Copied ${c}`), () => setCopied('Copy blocked'))} />
        ))}
      </div>
    </div>
  )
}

export function PalettePanel({ d, l, set }: Props) {
  return (
    <>
      <Choice label="Second color" value={d.scheme} options={(Object.keys(SCHEMES) as Scheme[]).map((s) => [s, SCHEMES[s][0]] as const)} onChange={(scheme) => set({ scheme }, true)} />
      <Strip name="Main" colors={l.brand} />
      <Strip name="Second" colors={l.second} />
      <Strip name="Neutral" colors={l.neutral} />
      <div>
        <p className="mb-1 text-sm font-medium">Your color, written four ways</p>
        <dl className="divide-y divide-line">
          {formats(d.seed).map(([name, text]) => (
            <div key={name} className="flex items-center gap-3 py-1.5 text-sm"><dt className="w-14 text-soft">{name}</dt><dd className="flex min-w-0 flex-1 items-center gap-3 font-mono text-[13px]"><span className="min-w-0 flex-1 break-words">{text}</span><CopyButton text={text} /></dd></div>
          ))}
        </dl>
      </div>
    </>
  )
}

const KINDS = [['linear', 'Linear'], ['radial', 'Radial'], ['conic', 'Conic']] as const
const BLENDS = [['oklch', 'Vivid'], ['oklab', 'Even'], ['srgb', 'Classic']] as const

export function GradientPanel({ d, l, set }: Props) {
  const [picked, setPicked] = useState(1)
  const bar = useRef<HTMLDivElement>(null)
  const g = l.gradient
  const at = Math.min(picked, g.stops.length - 1)
  const put = (part: Partial<Gradient>) => set({ gradient: { ...g, ...part } })
  const stop = (i: number, part: Partial<Gradient['stops'][number]>) => put({ stops: g.stops.map((s, k) => (k === i ? { ...s, ...part } : s)) })
  const move = (i: number, v: number) => stop(i, { at: Math.round(Math.min(100, Math.max(0, v))) })
  // A drag outlives the render it started in, so it always goes through the newest version.
  const latest = useRef(move)
  latest.current = move
  const add = () => {
    const s = sortStops(g.stops)
    // The new stop goes in the middle of the widest gap.
    const gap = s.slice(1).reduce((best, x, i) => (x.at - s[i].at > s[best + 1].at - s[best].at ? i : best), 0)
    put({ stops: [...g.stops, { color: between(s[gap].color, s[gap + 1].color, 3)[1], at: Math.round((s[gap].at + s[gap + 1].at) / 2) }] })
    setPicked(g.stops.length)
  }
  const classic = gradientCss(g, 'srgb')
  const css = g.blend === 'srgb' ? `background: ${classic};` : `/* For older browsers */\nbackground: ${classic};\nbackground: ${gradientCss(g)};`
  return (
    <>
      <div ref={bar} className="relative mx-3 h-14 rounded-lg" style={{ background: gradientCss({ ...g, kind: 'linear', angle: 90 }) }}>
        {g.stops.map((s, i) => (
          <button key={i} type="button" role="slider" aria-label={`Stop ${i + 1}, ${s.color}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={s.at} aria-current={i === at || undefined}
            className="stop-knob" style={{ left: `${s.at}%`, background: s.color, zIndex: i === at ? 1 : 0 }}
            onFocus={() => setPicked(i)}
            onPointerDown={(e) => (setPicked(i), dragIn(e, bar.current!, (x) => latest.current(i, x * 100)))}
            onKeyDown={(e) => {
              const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]
              if (by) (e.preventDefault(), move(i, s.at + by * (e.shiftKey ? 10 : 1)))
            }} />
        ))}
      </div>
      <div className="flex flex-wrap items-start gap-2">
        <div className="min-w-44 flex-1"><ColorField key={at} label={`Color of stop ${at + 1}`} value={g.stops[at].color} onChange={(color) => stop(at, { color })} /></div>
        <button type="button" className="btn min-h-11" disabled={g.stops.length >= 5} onClick={add}>Add stop</button>
        <button type="button" className="btn min-h-11" disabled={g.stops.length <= 2} onClick={() => (put({ stops: g.stops.filter((_, i) => i !== at) }), setPicked(0))}>Remove</button>
      </div>
      <Choice label="Shape" value={g.kind} options={KINDS} onChange={(kind) => put({ kind })} />
      {g.kind !== 'radial' && <Slider label="Angle" value={g.angle} min={0} max={360} unit="°" onChange={(angle) => put({ angle })} />}
      <Choice label="How colors mix" value={g.blend} options={BLENDS} onChange={(blend) => put({ blend })} />
      {d.gradient && <button type="button" className="btn" onClick={() => (set({ gradient: null }, true), setPicked(1))}>Match my color again</button>}
      <Snippet code={css} label="Copy gradient" />
    </>
  )
}

const TESTS = [['Body text', 4.5], ['Large text, icons and controls', 3], ['Body text, strictest level (AAA)', 7]] as const

export function ContrastPanel({ d, l, set }: Props) {
  const r = contrast(l.text, l.surface)
  const goal = r < 4.5 ? 4.5 : 7
  const text = r < 7 ? nearestReadable(l.text, l.surface, goal) : null
  const surface = r < 7 ? nearestReadable(l.surface, l.text, goal) : null
  const button = contrast(l.onBrand, d.seed)
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <div><p className="mb-1.5 text-sm font-medium" aria-hidden="true">Text</p><ColorField label="Text color" value={l.text} onChange={(v) => set({ text: v })} /></div>
        <div><p className="mb-1.5 text-sm font-medium" aria-hidden="true">Background</p><ColorField label="Background color" value={l.surface} onChange={(v) => set({ surface: v })} /></div>
      </div>
      <div className="rounded-lg p-4" style={{ background: l.surface, color: l.text }}>
        <p className="text-5xl font-extrabold tracking-tight">{ratioText(r)}<span className="text-2xl"> to 1</span></p>
        <p className="mt-2">This is how body text looks with these two colors.</p>
      </div>
      <ul className="divide-y divide-line text-sm">
        {TESTS.map(([name, need]) => (
          <li key={name} className="flex items-center justify-between gap-3 py-2"><span>{name} <span className="text-soft">needs {need}</span></span><strong className={r >= need ? 'text-good' : 'text-bad'}>{r >= need ? 'Passes' : 'Fails'}</strong></li>
        ))}
        <li className="flex items-center justify-between gap-3 py-2"><span>Button text on your color</span><strong className="text-good">{ratioText(button)}</strong></li>
      </ul>
      {(text || surface) && (
        <div>
          <p className="mb-2 text-sm">Smallest change that reaches {goal}:</p>
          <div className="flex flex-wrap gap-2">
            {text && <button type="button" className="btn" onClick={() => set({ text, surface: l.surface })}><span aria-hidden="true" className="size-4 rounded-sm" style={{ background: text }} />Text {text}</button>}
            {surface && <button type="button" className="btn" onClick={() => set({ surface, text: l.text })}><span aria-hidden="true" className="size-4 rounded-sm ring-1 ring-line" style={{ background: surface }} />Background {surface}</button>}
          </div>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn" onClick={() => set({ text: l.surface, surface: l.text })}>Swap</button>
        {(d.text || d.surface) && <button type="button" className="btn" onClick={() => set({ text: null, surface: null }, true)}>Match my color again</button>}
      </div>
    </>
  )
}

export function ShadowPanel({ d, l, set }: Props) {
  const s = d.shadow
  const put = (part: Partial<Design['shadow']>) => set({ shadow: { ...s, ...part } })
  return (
    <>
      <p className="text-sm text-soft">Drag the lamp, or set the exact numbers here.</p>
      <div className="space-y-1">
        <Slider label="Sideways" value={s.x} min={-REACH} max={REACH} unit="px" onChange={(x) => put({ x })} />
        <Slider label="Down" value={s.y} min={-REACH} max={REACH} unit="px" onChange={(y) => put({ y })} />
        <Slider label="Softness" value={s.blur} min={0} max={120} unit="px" onChange={(blur) => put({ blur })} />
        <Slider label="Size" value={s.spread} min={-30} max={30} unit="px" onChange={(spread) => put({ spread })} />
        <Slider label="Strength" value={s.strength} min={0} max={100} unit="%" onChange={(strength) => put({ strength })} />
        <Slider label="Layers" value={s.layers} min={1} max={6} onChange={(layers) => put({ layers })} />
      </div>
      <Check checked={s.tint} onChange={(tint) => put({ tint })}>Tint the shadow with my color</Check>
      <Snippet code={`box-shadow: ${l.shadow.replaceAll('), ', '),\n  ')};`} label="Copy shadow" />
    </>
  )
}

const PLACES = ['Top left', 'Top right', 'Bottom right', 'Bottom left']
const EDGES = ['Top edge', 'Right edge', 'Bottom edge', 'Left edge']

export function CornersPanel({ d, set }: Props) {
  const c = d.corners
  const put = (part: Partial<Design['corners']>) => set({ corners: { ...c, ...part } })
  return (
    <>
      <Choice label="Corners" value={c.mode} options={[['same', 'All the same'], ['each', 'Each one'], ['blob', 'Blob']]} onChange={(mode) => set({ corners: { ...c, mode } }, true)} />
      <div className="space-y-1">
        {c.mode === 'same' && <Slider label="Radius" value={c.all} min={0} max={80} unit="px" onChange={(all) => put({ all })} />}
        {c.mode === 'each' && PLACES.map((p, i) => <Slider key={p} label={p} value={c.each[i]} min={0} max={80} unit="px" onChange={(v) => put({ each: c.each.map((x, k) => (k === i ? v : x)) })} />)}
        {c.mode === 'blob' && EDGES.map((p, i) => <Slider key={p} label={p} value={c.blob[i]} min={0} max={100} unit="%" onChange={(v) => put({ blob: c.blob.map((x, k) => (k === i ? v : x)) })} />)}
      </div>
      <Check checked={c.smooth} onChange={(smooth) => put({ smooth })}>Smooth corners (squircle)</Check>
      {c.smooth && <p className="text-sm text-soft">Browsers that do not support this yet show ordinary round corners.</p>}
      <Snippet code={`border-radius: ${radiusCss(c)};${c.smooth ? '\ncorner-shape: squircle;' : ''}`} label="Copy corners" />
    </>
  )
}

export function SvgPanel({ s, onTaken }: { s: SvgState; onTaken: () => void }) {
  const r = s.result
  const put = (part: Partial<SvgOptions>) => s.setOptions({ ...s.options, ...part })
  const saved = r ? 1 - r.after / r.before : 0
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <label className="btn focus-within:outline-2 focus-within:outline-accent">Open SVG file<input type="file" accept=".svg,image/svg+xml" className="sr-only" onChange={(e) => (s.open(e.target.files?.[0]), (e.target.value = ''))} /></label>
        <button type="button" className="btn" onClick={s.sample}>Example</button>
      </div>
      <textarea aria-label="SVG code" value={s.source} onChange={(e) => s.setSource(e.target.value)} spellCheck={false} placeholder="Paste SVG code here, or drop a file on the page" className="field block h-32 w-full resize-y p-3 font-mono text-[13px] leading-relaxed" />
      <Slider label="Decimals kept" value={s.options.precision} min={0} max={6} onChange={(precision) => put({ precision })} />
      <div>
        <Check checked={s.options.keepIds} onChange={(keepIds) => put({ keepIds })}>Keep IDs, for CSS or scripts</Check>
        <Check checked={s.options.fluid} onChange={(fluid) => put({ fluid })}>Remove fixed width and height</Check>
        <Check checked={s.options.noScripts} onChange={(noScripts) => put({ noScripts })}>Remove scripts</Check>
      </div>
      {s.problem && <Note tone="bad">{s.problem}</Note>}
      {r && (
        <>
          <p role="status"><strong className="text-3xl font-extrabold tracking-tight">{saved > 0.0005 ? `${Math.floor(saved * 1000) / 10}% smaller` : 'Already as small as it gets'}</strong><span className="mt-1 block text-sm text-soft">{bytes(r.before)} before, {bytes(r.after)} after</span></p>
          {r.changed === null ? <Note tone="warn">This picture could not be drawn here, so check the result yourself.</Note>
            : r.changed < 0.002 ? <Note tone="good">Compared pixel by pixel: no visible difference.</Note>
            : <Note tone="warn">{Math.max(0.1, Math.round(r.changed * 1000) / 10)}% of the picture looks different. Keep more decimals, or compare the two before you use it.</Note>}
          {r.notes.map((n) => <Note key={n} tone="info">{n}</Note>)}
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-main" onClick={() => (download(s.name.replace(/(\.svg)?$/i, '.min.svg'), r.svg, 'image/svg+xml'), onTaken())}>Download SVG</button>
            <CopyButton text={r.svg} label="Copy SVG" onCopied={onTaken} />
            <CopyButton text={dataUri(r.svg)} label="Copy for CSS" onCopied={onTaken} />
          </div>
        </>
      )}
    </>
  )
}

const FILES: Record<Format, [string, string]> = { css: ['design.css', 'text/css'], tailwind: ['theme.css', 'text/css'], json: ['design.json', 'application/json'] }

export function CodePanel({ d, onTaken }: { d: Design; onTaken: () => void }) {
  const [format, setFormat] = useState<Format>('css')
  const code = exportCode(d, format)
  return (
    <>
      <Choice label="Everything, as" value={format} options={[['css', 'CSS variables'], ['tailwind', 'Tailwind 4'], ['json', 'JSON']]} onChange={setFormat} />
      <pre aria-label="Code" tabIndex={0} className="h-80 overflow-auto rounded-lg bg-sunk p-3 font-mono text-[13px] leading-relaxed">{code}</pre>
      <div className="flex flex-wrap gap-2">
        <CopyButton className="btn btn-main" text={code} label="Copy everything" onCopied={onTaken} />
        <button type="button" className="btn" onClick={() => (download(...([FILES[format][0], code, FILES[format][1]] as const)), onTaken())}>Download file</button>
      </div>
      {format === 'tailwind' && <p className="text-sm text-soft">Paste it below <code className="font-mono">@import 'tailwindcss'</code>, then use classes such as <code className="font-mono">bg-brand-500</code>, <code className="font-mono">bg-brand</code>, <code className="font-mono">shadow-card</code> and <code className="font-mono">rounded-card</code>.</p>}
    </>
  )
}
