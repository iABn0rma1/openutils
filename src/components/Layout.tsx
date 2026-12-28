import { useEffect, useState, type ReactNode } from 'react'
import { site, toolById, tools, type ToolId } from '../site'
import { USED_EVENT } from './ui'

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
                className="flex min-h-11 items-center px-2.5 text-sm whitespace-nowrap text-soft -outline-offset-2 hover:text-ink aria-[current]:font-semibold aria-[current]:text-accent xl:min-h-14"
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

/** Stays hidden until the visitor has copied or exported something. */
function SupportNote({ name }: { name: string }) {
  const [used, setUsed] = useState(false)
  useEffect(() => {
    const on = () => setUsed(true)
    window.addEventListener(USED_EVENT, on)
    return () => window.removeEventListener(USED_EVENT, on)
  }, [])
  if (!used) return null
  return (
    <aside className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-line px-4 py-3 text-sm">
      <p className="text-soft">
        <strong className="text-ink">Was {name} useful?</strong> It is free and open source. A star helps other people find it.
      </p>
      <a className="btn" href={site.repo}>Star on GitHub</a>
      {site.supportUrl && <a className="btn" href={site.supportUrl}>Buy me a coffee</a>}
    </aside>
  )
}

export function ToolPage({ id, children, docs }: { id: ToolId; children: ReactNode; docs: ReactNode }) {
  const tool = toolById(id)
  return (
    <Shell current={id}>
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2 py-6">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight">{tool.name}</h1>
            <p className="mt-1 text-soft">{tool.lead}</p>
          </div>
          <p className="text-sm text-soft">
            {tool.network ? 'Requests go straight from your browser to the API.' : 'Your input stays in this browser tab.'}
          </p>
        </div>
        {children}
        <SupportNote name={tool.name} />
        <div className="prose-tool mt-16 max-w-2xl">{docs}</div>
      </div>
    </Shell>
  )
}
