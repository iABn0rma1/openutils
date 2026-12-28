import { useState } from 'react'
import { site } from '../site'

/** Shown once someone has something to take away. Closing it lasts for the visit. */
export function useThanks() {
  const [state, setState] = useState<'no' | 'show' | 'closed'>('no')
  return { open: state === 'show', show: () => setState((s) => (s === 'closed' ? s : 'show')), close: () => setState('closed') }
}

export function Thanks({ title, name, onClose }: { title: string; name: string; onClose: () => void }) {
  return (
    <aside className="fixed right-4 bottom-4 left-4 z-50 rounded-lg border border-line bg-panel p-5 text-ink shadow-2xl sm:left-auto sm:w-96">
      <h2 className="text-lg font-bold">{title}</h2>
      <p className="mt-1.5 text-sm leading-relaxed text-soft">
        {name} is free, with no watermark and nothing held back. {site.supportUrl ? 'If it saved you some time, you can help pay for the next tool.' : 'If it saved you some time, a star on GitHub helps other people find it.'}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {site.supportUrl && <a className="btn btn-main" href={site.supportUrl} target="_blank" rel="noopener">Buy me a coffee</a>}
        <a className={site.supportUrl ? 'btn' : 'btn btn-main'} href={site.repo} target="_blank" rel="noopener">Star on GitHub</a>
        <button type="button" className="btn" onClick={onClose}>Close</button>
      </div>
    </aside>
  )
}

export function SupportBand({ color, children }: { color: string; children: string }) {
  return (
    <section style={{ background: color }} className="mt-20 grid items-center gap-x-16 gap-y-6 rounded-xl px-6 py-10 text-white sm:px-12 md:grid-cols-[1fr_auto]">
      <div className="max-w-xl">
        <h2 className="text-3xl font-extrabold tracking-tight">Free, without the catch</h2>
        <p className="mt-3 text-lg leading-relaxed text-white/80">
          {children} One developer builds these tools in the open. {site.supportUrl ? 'Support from people who use them pays for the next one.' : 'If you like this one, telling someone about it is the best help there is.'}
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        {site.supportUrl && <a className="btn btn-main min-h-12 px-5 text-base" href={site.supportUrl}>Buy me a coffee</a>}
        <a className="btn min-h-12 border-transparent bg-white px-5 text-base text-[#0a1a37]" href={site.repo}>Star on GitHub</a>
      </div>
    </section>
  )
}
