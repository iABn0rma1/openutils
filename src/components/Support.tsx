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
        {site.supportUrl && <a className="btn" href={site.sponsorUrl} target="_blank" rel="noopener"><span className="text-[#bf3989] dark:text-[#db61a2]" aria-hidden="true">♥</span> Sponsor</a>}
        <a className={site.supportUrl ? 'btn' : 'btn btn-main'} href={site.repo} target="_blank" rel="noopener">Star on GitHub</a>
        <button type="button" className="btn" onClick={onClose}>Close</button>
      </div>
    </aside>
  )
}
