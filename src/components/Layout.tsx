import { useEffect, useRef, type ReactNode } from 'react'
import { site, toolById, tools, type ToolId } from '../site'
import { SupportBand, Thanks, useThanks } from './Support'
import { USED_EVENT } from './ui'
import './worlds.css'

function ThemeButton() {
  const toggle = () => {
    const dark = document.documentElement.classList.toggle('dark')
    try {
      localStorage.setItem('openutils:theme', dark ? 'dark' : 'light')
    } catch {
      /* Private mode: the choice lasts for this page only. */
    }
  }
  return (
    <button type="button" onClick={toggle} className="btn size-9 px-0" aria-label="Switch between light and dark">
      <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
        <circle cx="10" cy="10" r="7.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
        <path d="M10 2.5a7.5 7.5 0 0 1 0 15z" fill="currentColor" />
      </svg>
    </button>
  )
}

export function Shell({ current, children }: { current?: ToolId; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="btn sr-only focus:not-sr-only focus:absolute focus:z-10 focus:m-2">
        Skip to content
      </a>
      <header className="border-b border-line bg-panel">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 px-4 sm:px-6">
          <a href="/" className="flex min-h-14 items-center gap-2 font-bold">
            <img src="/favicon.svg" alt="" width="24" height="24" />
            {site.name}
          </a>
          <div className="ml-auto flex items-center gap-2 xl:order-last">
            <a href={site.repo} className="btn">Star on GitHub</a>
            <ThemeButton />
          </div>
          <nav
            aria-label="Tools"
            className="-mx-4 flex w-[calc(100%+2rem)] overflow-x-auto px-2 sm:-mx-6 sm:w-[calc(100%+3rem)] sm:px-4 xl:mx-0 xl:w-auto xl:px-0"
          >
            {tools.map((t) => (
              <a
                key={t.id}
                href={t.path}
                aria-current={t.id === current ? 'page' : undefined}
                className="flex min-h-11 items-center px-2.5 text-sm xl:px-2 whitespace-nowrap text-soft -outline-offset-2 hover:text-ink aria-[current]:font-semibold aria-[current]:text-accent xl:min-h-14"
              >
                {t.short ?? t.name}
              </a>
            ))}
          </nav>
        </div>
      </header>
      <main id="main" className="flex-1">{children}</main>
      <footer className="mt-20 border-t border-line">
        <div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-x-8 gap-y-3 px-4 py-8 text-sm text-soft sm:px-6">
          <p>
            Free and open source, by <a className="underline underline-offset-2 hover:text-ink" href={site.author.url}>{site.author.name}</a>.
          </p>
          <p className="flex flex-wrap gap-x-5 gap-y-2">
            <a className="hover:text-ink" href={site.repo}>Source code</a>
            <a className="hover:text-ink" href={`${site.repo}/issues/new/choose`}>Report a bug or request a feature</a>
            {site.supportUrl && <a className="hover:text-ink" href={site.supportUrl}>Support this project</a>}
          </p>
        </div>
      </footer>
    </div>
  )
}

/** A tool in a world of its own: a headline, the tool itself, then what is worth knowing about it. */
export function ToolPage({ id, headline, pitch, band, demo, privacy, children, docs }: {
  id: ToolId; headline: string; /** Starts the "Free, without the catch" section. */ pitch: string; /** Colour of that section. */ band: string
  demo?: boolean; /** Replaces the line about where input goes. */ privacy?: string; children: ReactNode; docs: ReactNode
}) {
  const tool = toolById(id)
  const thanks = useThanks()
  const show = useRef(thanks.show)
  useEffect(() => {
    const on = () => show.current()
    window.addEventListener(USED_EVENT, on)
    return () => window.removeEventListener(USED_EVENT, on)
  }, [])
  return (
    <Shell current={id}>
      <section aria-label={tool.name} className={`world w-${id}`}>
        <div className="mx-auto max-w-[100rem] px-4 pt-7 pb-10 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-4">
            <div>
              <div className="flex flex-wrap gap-x-5 text-sm"><h1 className="font-bold">{tool.name}</h1>{demo && <p>Demo running. Click anywhere to take over.</p>}</div>
              <p className="mt-1.5 text-[2.6rem] leading-[1.02] font-extrabold tracking-tight text-balance sm:text-6xl">{headline}</p>
            </div>
            <p className="max-w-sm leading-relaxed">
              {tool.lead} {privacy ? privacy : tool.network ? 'Requests go straight from your browser to the API.' : 'Your input stays in this browser.'}
            </p>
          </div>
          <div className="mt-7 text-ink">{children}</div>
        </div>
        {thanks.open && <Thanks title="Glad that helped" name={tool.name} onClose={thanks.close} />}
      </section>
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <SupportBand color={band}>{pitch}</SupportBand>
        <div className="prose-tool mt-20 max-w-2xl">{docs}</div>
      </div>
    </Shell>
  )
}
