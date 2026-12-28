import { useEffect, useRef, useState } from 'react'
import { plural, type Report } from './report'

const month = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })
/** How close the pointer has to be, in pixels. Some parts are only a few pixels wide. */
const REACH = 14

// The part under the pointer comes forward and the rest steps back.
const FOCUS = `svg{display:block;width:100%;height:auto}
[data-repo],[data-language]{transition:opacity .2s,scale .25s cubic-bezier(.3,1.5,.5,1),filter .2s}
circle[data-repo]{transform-box:fill-box;transform-origin:center}
.near [data-repo]:not(.on),.near [data-language]:not(.on){opacity:.32}
.on{filter:brightness(1.15)}.p.on{scale:1.22}.s.on{scale:1.5}circle.on{scale:1.7}
@media(prefers-reduced-motion:reduce){[data-repo],[data-language]{transition:none}}`

interface Tip { title: string; lines: string[]; x: number; y: number; below: boolean; link: string }

/** The widget with a pointer on it. A shadow root keeps its styles and ids away from the page and from the other preview. */
export function Live({ svg, label, width, report }: { svg: string; label: string; width: number; report: Report }) {
  const host = useRef<HTMLDivElement>(null)
  const [tip, setTip] = useState<Tip | null>(null)

  useEffect(() => {
    const root = host.current!.shadowRoot ?? host.current!.attachShadow({ mode: 'open' })
    root.innerHTML = `<style>${FOCUS}</style>${svg}`
    root.querySelector('svg')!.setAttribute('aria-hidden', 'true')
    root.querySelector('title')?.remove() // The browser would show it as a second tooltip.
    setTip(null)
  }, [svg])

  const point = (at: { clientX: number; clientY: number } | null) => {
    const root = host.current!.shadowRoot
    if (!root) return
    let best: Element | null = null
    let least = REACH
    if (at) for (const el of root.querySelectorAll('[data-repo],[data-language]')) {
      const b = el.getBoundingClientRect()
      const away = Math.hypot(Math.max(b.left - at.clientX, 0, at.clientX - b.right), Math.max(b.top - at.clientY, 0, at.clientY - b.bottom))
      // Inside several at once, the one whose middle is closest wins.
      const far = away || Math.hypot((b.left + b.right) / 2 - at.clientX, (b.top + b.bottom) / 2 - at.clientY) / 1000
      if (far < least) [best, least] = [el, far]
    }
    const old = root.querySelector('.on')
    if (old === best) return
    old?.classList.remove('on')
    best?.classList.add('on')
    root.querySelector('svg')!.classList.toggle('near', !!best)
    if (!best) return setTip(null)

    const box = host.current!.getBoundingClientRect()
    const b = best.getBoundingClientRect()
    const below = b.top - box.top < 90
    const place = { x: Math.min(82, Math.max(18, (((b.left + b.right) / 2 - box.left) / box.width) * 100)), y: below ? b.bottom - box.top + 10 : box.bottom - b.top + 10, below }
    const language = best.getAttribute('data-language')
    if (language) {
      const mine = report.own.filter((r) => r.language === language)
      return setTip({ ...place, title: language, lines: [plural(mine.length, 'repository', 'repositories'), mine.slice(0, 3).map((r) => r.name).join(', ')], link: '' })
    }
    const r = report.own.find((x) => x.name === best.getAttribute('data-repo'))
    setTip(r ? { ...place, title: r.name, lines: [[r.stargazers_count > 0 && plural(r.stargazers_count, 'star'), r.language].filter(Boolean).join(', '), `Created ${month(r.created_at)}`], link: r.html_url } : null)
  }

  return (
    <div className="relative mx-auto" style={{ maxWidth: width }}>
      <div ref={host} role="img" aria-label={label} style={{ cursor: tip?.link ? 'pointer' : undefined }}
        onPointerMove={point} onPointerDown={point} onPointerLeave={() => point(null)}
        onClick={(e) => { if (tip?.link && (e.nativeEvent as PointerEvent).pointerType === 'mouse') window.open(tip.link, '_blank', 'noopener') }} />
      {tip && (
        <div role="tooltip" className="pointer-events-none absolute z-10 w-max max-w-56 -translate-x-1/2 rounded-lg border border-line bg-panel px-3 py-2 text-sm text-ink shadow-2xl" style={{ left: `${tip.x}%`, [tip.below ? 'top' : 'bottom']: tip.y }}>
          <p className="font-bold wrap-anywhere">{tip.title}</p>
          {tip.lines.filter(Boolean).map((l) => <p key={l} className="text-soft wrap-anywhere">{l}</p>)}
        </div>
      )}
    </div>
  )
}
