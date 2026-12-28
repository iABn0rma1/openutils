import { useEffect, useId, useState, type PointerEvent, type ReactNode } from 'react'
import { parseColor } from './color'

/** Follows a pointer from press to release, as fractions of the box it moves in. */
export function dragIn(e: PointerEvent<HTMLElement>, box: HTMLElement, move: (x: number, y: number) => void) {
  const el = e.currentTarget
  el.setPointerCapture(e.pointerId)
  const on = (ev: globalThis.PointerEvent) => {
    const r = box.getBoundingClientRect()
    move((ev.clientX - r.left) / r.width, (ev.clientY - r.top) / r.height)
  }
  const off = () => {
    el.removeEventListener('pointermove', on)
    el.removeEventListener('lostpointercapture', off)
  }
  el.addEventListener('pointermove', on)
  el.addEventListener('lostpointercapture', off)
}

export function ColorField({ label, value, onChange, big }: { label: string; value: string; onChange: (hex: string) => void; big?: boolean }) {
  const [draft, setDraft] = useState(value)
  const id = useId()
  const parsed = parseColor(draft)
  useEffect(() => {
    setDraft((d) => {
      const p = parseColor(d)
      return 'hex' in p && p.hex === value ? d : value
    })
  }, [value])
  const problem = 'problem' in parsed ? parsed.problem : ''
  return (
    <div>
      <div className={`flex items-stretch overflow-hidden rounded-lg border border-line bg-panel text-ink focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-current ${big ? 'h-16 shadow-lg' : 'h-11'}`}>
        <input type="color" aria-label={`${label}, picker`} value={value} onChange={(e) => onChange(e.target.value)} className={`color-well h-full shrink-0 cursor-pointer border-0 border-r border-line bg-transparent p-0 ${big ? 'w-20' : 'w-12'}`} />
        <input aria-label={label} aria-invalid={!!problem} aria-describedby={problem ? id : undefined} value={draft} spellCheck={false} autoComplete="off" autoCapitalize="off"
          onFocus={(e) => e.target.select()} onBlur={() => problem && setDraft(value)}
          onChange={(e) => {
            setDraft(e.target.value)
            const p = parseColor(e.target.value)
            if ('hex' in p) onChange(p.hex)
          }}
          className={`min-w-0 flex-1 bg-transparent px-3 font-mono outline-none ${big ? 'text-xl font-bold' : 'text-sm'}`} />
      </div>
      {problem && <p id={id} role="status" className="mt-2 rounded-md bg-bad-wash px-2.5 py-1.5 text-sm text-bad">{problem}</p>}
    </div>
  )
}

export function Slider({ label, value, min, max, unit = '', onChange }: { label: string; value: number; min: number; max: number; unit?: string; onChange: (v: number) => void }) {
  return (
    <label className="grid grid-cols-[6.5rem_1fr_3.5rem] items-center gap-3 text-sm">
      <span className="font-medium">{label}</span>
      <input type="range" min={min} max={max} value={value} onChange={(e) => onChange(Number(e.target.value))} className="h-8 w-full min-w-0 accent-(--accent)" />
      <span className="text-right font-mono text-soft" aria-hidden="true">{value}{unit}</span>
    </label>
  )
}

export function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void }) {
  return (
    <div>
      <p className="mb-1.5 text-sm font-medium" aria-hidden="true">{label}</p>
      <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
        {options.map(([id, text]) => (
          <button key={id} type="button" aria-pressed={id === value} onClick={() => onChange(id)}
            className="min-h-9 rounded-md border border-line px-3 text-sm font-medium text-soft hover:text-ink aria-pressed:border-accent aria-pressed:bg-wash aria-pressed:text-ink">{text}</button>
        ))}
      </div>
    </div>
  )
}

export function Check({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <label className="flex min-h-9 items-center gap-2.5 text-sm">
      <input type="checkbox" className="size-4 accent-(--accent)" checked={checked} onChange={(e) => onChange(e.target.checked)} /> {children}
    </label>
  )
}
