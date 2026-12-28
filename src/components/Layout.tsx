import { useEffect, useRef, type ReactNode } from 'react'
import { RELATED, site, toolById, tools, views, type Tool, type ToolId, type View } from '../site'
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

/** The page heading: the name, then what it is in the words people search with. */
export const Title = ({ page, className = '', rest = '' }: { page: Tool | View; className?: string; rest?: string }) => (
  <h1 className={className}><strong>{page.name}</strong><span className={rest}>: {page.what}</span></h1>
)

const Card = ({ page }: { page: Tool | View }) => (
  <li className="relative border-t border-line pt-3">
    <a href={page.path} className="font-bold after:absolute after:inset-0 hover:text-accent">{page.name}</a>
    <p className="mt-1 leading-relaxed text-soft">{page.lead}</p>
  </li>
)

/** Where to go next: the other jobs this tool does, and tools that go with it. */
function Next({ id, view }: { id: ToolId; view?: View }) {
  const tool = toolById(id)
  const jobs = [...(view ? [tool] : []), ...views.filter((v) => v.tool === id && v !== view)]
  return (
    <div className="mx-auto max-w-7xl px-4 pt-20 sm:px-6">
      {jobs.length > 0 && (
        <section>
          <h2 className="text-2xl font-extrabold tracking-tight">More from {tool.name}</h2>
          <ul className="mt-5 mb-14 grid gap-x-10 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">{jobs.map((p) => <Card key={p.path} page={p} />)}</ul>
        </section>
      )}
      <section>
        <h2 className="text-2xl font-extrabold tracking-tight">Goes well with</h2>
        <ul className="mt-5 grid gap-x-10 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">{RELATED[id].map((t) => <Card key={t} page={toolById(t)} />)}</ul>
      </section>
    </div>
  )
}

export function Shell({ current, view, children }: { current?: ToolId; view?: View; children: ReactNode }) {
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
      <main id="main" className="flex-1">
        {children}
        {current && <Next id={current} view={view} />}
      </main>
      <footer className="mt-20 border-t border-line">
        <nav aria-label="All pages" className="mx-auto max-w-7xl px-4 pt-8 sm:px-6">
          <ul className="columns-2 gap-x-8 text-sm text-soft sm:columns-3 lg:columns-5">
            {[...tools, ...views].map((p) => <li key={p.path} className="break-inside-avoid"><a className="inline-block py-1.5 hover:text-ink" href={p.path}>{p.name}</a></li>)}
          </ul>
        </nav>
        <div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-x-8 gap-y-3 px-4 py-8 text-sm text-soft sm:px-6">
          <p>
            Free and open source, by <a className="underline underline-offset-2 hover:text-ink" href={site.author.url}>{site.author.name}</a>.
          </p>
          <p className="flex flex-wrap gap-x-5 gap-y-2">
            <a className="hover:text-ink" href={site.repo}>Source code</a>
            <a className="hover:text-ink" href={`mailto:${site.author.email}`}>{site.author.email}</a>
            <a className="hover:text-ink" href={`${site.repo}/issues/new/choose`}>Report a bug or request a feature</a>
            {site.supportUrl && <a className="hover:text-ink" href={site.supportUrl}>Support this project</a>}
          </p>
        </div>
      </footer>
    </div>
  )
}

/** A tool in a world of its own: a headline, the tool itself, then what is worth knowing about it. */
export function ToolPage({ id, view, headline, pitch, band, demo, children, docs }: {
  id: ToolId; /** Set when the page is for one job of the tool. Its words replace the tool's own. */ view?: View; headline: string; /** Starts the "Free, without the catch" section. */ pitch: string; /** Color of that section. */ band: string
  demo?: boolean; children: ReactNode; docs: ReactNode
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
    <Shell current={id} view={view}>
      <section aria-label={tool.name} className={`world w-${id}`}>
        <div className="mx-auto max-w-[100rem] px-4 pt-7 pb-10 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-4">
            <div>
              <div className="flex flex-wrap gap-x-5 text-sm"><Title page={view ?? tool} />{demo && <p>Demo running. Click anywhere to take over.</p>}</div>
              <p className="mt-1.5 text-[2.6rem] leading-[1.02] font-extrabold tracking-tight text-balance sm:text-6xl">{view?.headline ?? headline}</p>
            </div>
            <p className="max-w-sm leading-relaxed">
              {(view ?? tool).lead} {tool.network ? 'Requests go straight from your browser to the API.' : 'Your input stays in this browser.'}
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
