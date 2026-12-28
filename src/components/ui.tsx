import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { makeShareLink } from '../lib/share'

/** Fired after someone gets a result, which is when the support note appears. */
export const USED_EVENT = 'openutils:used'
export const markUsed = () => window.dispatchEvent(new Event(USED_EVENT))

export function CopyButton({
  text, label = 'Copy', className = 'btn', disabled, onCopied,
}: { text: string | (() => string); label?: string; className?: string; disabled?: boolean; onCopied?: () => void }) {
  const [state, setState] = useState<'idle' | 'done' | 'failed'>('idle')
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  return (
    <button
      type="button"
      className={className}
      disabled={disabled}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(typeof text === 'function' ? text() : text)
          setState('done')
          markUsed()
          onCopied?.()
        } catch {
          setState('failed')
        }
        clearTimeout(timer.current)
        timer.current = setTimeout(() => setState('idle'), 1600)
      }}
    >
      <span aria-live="polite">
        {state === 'done' ? 'Copied' : state === 'failed' ? 'Copy blocked' : label}
      </span>
    </button>
  )
}

export function ShareButton({ state }: { state: () => unknown }) {
  const [msg, setMsg] = useState('')
  return (
    <button
      type="button"
      className="btn"
      title="The link holds your input after the #, which is never sent to a server"
      onClick={async () => {
        const link = makeShareLink(state())
        if (!link) setMsg('Too large to share')
        else
          try {
            await navigator.clipboard.writeText(link)
            setMsg('Link copied')
            markUsed()
          } catch {
            setMsg('Copy blocked')
          }
        setTimeout(() => setMsg(''), 2000)
      }}
    >
      <span aria-live="polite">{msg || 'Copy share link'}</span>
    </button>
  )
}

export function Tabs<T extends string>({
  tabs, value, onChange, label,
}: { tabs: readonly (readonly [T, string])[]; value: T; onChange: (v: T) => void; label: string }) {
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = tabs.findIndex(([id]) => id === value)
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    if (!step) return
    e.preventDefault()
    const next = (i + step + tabs.length) % tabs.length
    onChange(tabs[next][0])
    ;(e.currentTarget.children[next] as HTMLElement).focus()
  }
  return (
    <div role="tablist" aria-label={label} onKeyDown={onKey} className="flex gap-1 overflow-x-auto border-b border-line">
      {tabs.map(([id, text]) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={id === value}
          tabIndex={id === value ? 0 : -1}
          onClick={() => onChange(id)}
          className={`-mb-px min-h-10 border-b-2 px-3 text-sm font-semibold whitespace-nowrap -outline-offset-2 ${
            id === value ? 'border-accent text-accent' : 'border-transparent text-soft hover:text-ink'
          }`}
        >
          {text}
        </button>
      ))}
    </div>
  )
}

const tones = {
  good: 'bg-good-wash text-good',
  warn: 'bg-warn-wash text-warn',
  bad: 'bg-bad-wash text-bad',
  info: 'bg-wash text-ink',
}

export function Note({ tone, children }: { tone: keyof typeof tones; children: ReactNode }) {
  return (
    <div role="status" className={`rounded-md px-3 py-2 text-sm leading-relaxed ${tones[tone]}`}>
      {children}
    </div>
  )
}

export function PanelHead({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex min-h-12 flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-1.5">
      <h2 className="label">{title}</h2>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  )
}
