import '@fontsource-variable/bricolage-grotesque/standard.css'
import '@fontsource-variable/newsreader/wght.css'
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { ToolPage } from '../../components/Layout'
import { markUsed, Note, ShareButton } from '../../components/ui'
import { download } from '../../lib/download'
import { linkFonts, packFonts } from '../../lib/fonts'
import { useTour } from '../../lib/hooks'
import { readShare } from '../../lib/share'
import { recall } from '../github/cache'
import { fetchProfile, GitHubError, readName } from '../github/github'
import { EXAMPLE } from './example'
import { blankJob, blankProject, fromGitHub, MAX, readPortfolio, safeUrl, splitList, type Portfolio, type ThemeId } from './model'
import { packPhoto } from './photo'
import { renderBody, renderCss, renderPage } from './render'
import { THEMES, themeOf } from './themes'

const STORE = 'openutils:portfolio'
/** The demo tries every outfit on the same person and ends where it began. */
const TOUR: (ThemeId | null)[] = ['journal', 'console', 'index', null]
const FIRST = renderPage(EXAMPLE)

export default function PortfolioGenerator() {
  const [p, setP] = useState<Portfolio>(EXAMPLE)
  const [account, setAccount] = useState('')
  const [waiting, setWaiting] = useState(false)
  const [message, setMessage] = useState<{ tone: 'good' | 'bad'; text: string } | null>(null)
  const [before, setBefore] = useState<Portfolio | null>(null)
  const [phone, setPhone] = useState(false)
  const [saved, setSaved] = useState(false)
  const [outfit, setOutfit] = useState<ThemeId | null>(null)
  const frame = useRef<HTMLIFrameElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const running = useRef<AbortController>(undefined)

  // Saving, only after a change made here.
  const latest = useRef(p)
  latest.current = p
  const unsaved = useRef(false)
  const change = (next: Portfolio) => {
    latest.current = next
    unsaved.current = true
    setP(next)
  }
  const set = (part: Partial<Portfolio>) => change({ ...latest.current, ...part })
  const flush = useCallback(() => {
    if (!unsaved.current) return
    try {
      localStorage.setItem(STORE, JSON.stringify(latest.current))
      unsaved.current = false
    } catch {
      setMessage({ tone: 'bad', text: 'This browser did not save your changes. Save a draft file before you close the page.' })
    }
  }, [])
  useEffect(() => {
    const t = setTimeout(flush, 400)
    return () => clearTimeout(t)
  }, [p, flush])

  const tour = useTour(TOUR.length, 2800, (i) => setOutfit(TOUR[i]))
  const theme = (tour.on && outfit) || p.theme
  const shown = theme === p.theme ? p : { ...p, theme, color: '' }

  // The preview is the page people download, updated in place so it never blinks or loses its scroll position.
  const wearing = useRef(EXAMPLE.theme)
  const paint = useCallback((site: Portfolio) => {
    const doc = frame.current?.contentDocument
    const style = doc?.querySelector('style')
    if (!doc || !style || !doc.body) return
    if (!doc.documentElement.dataset.ready) {
      doc.documentElement.dataset.ready = 'yes'
      // Links are for the finished site. Here they would replace the preview.
      doc.addEventListener('click', (e) => (e.target as Element).closest?.('a') && e.preventDefault())
      // The page around it cannot see clicks in here, and the demo has to stop for them.
      doc.addEventListener('pointerdown', () => window.dispatchEvent(new Event('pointerdown')))
    }
    const css = linkFonts(themeOf(site.theme).families) + renderCss(site)
    if (style.textContent !== css) style.textContent = css
    const body = renderBody(site)
    if (doc.body.dataset.html !== body) {
      doc.body.innerHTML = body
      doc.body.dataset.html = body
    }
    if (wearing.current !== site.theme) {
      wearing.current = site.theme
      doc.defaultView?.scrollTo({ top: 0, behavior: 'instant' })
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) doc.body.animate([{ opacity: 0, transform: 'translateY(24px)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' })
    }
  }, [])
  const showing = useRef(shown)
  showing.current = shown
  useEffect(() => paint(showing.current), [p, theme, paint])

  const bring = useCallback(async (input: string) => {
    const name = readName(input)
    if (!name) return setMessage({ tone: 'bad', text: input.trim() ? 'A GitHub username has only letters, numbers and single hyphens, such as torvalds.' : 'Type a GitHub username first.' })
    running.current?.abort()
    const stop = (running.current = new AbortController())
    setMessage(null)
    setAccount(name)
    setWaiting(true)
    try {
      const profile = recall(name) ?? (await fetchProfile(name, Date.now, (...a) => fetch(...a), stop.signal, false))
      const avatar = new URL(profile.user.avatar_url || 'https://avatars.githubusercontent.com/')
      avatar.searchParams.set('s', '480')
      // A page without a photo is better than no page.
      const photo = await packPhoto(avatar.href).catch(() => '')
      if (stop.signal.aborted) return
      const old = latest.current
      setBefore(old)
      const next = fromGitHub(profile, photo, old)
      change(next)
      setSaved(false)
      setMessage({ tone: 'good', text: `Here is a first draft from ${profile.user.login}, with ${next.projects.length} of ${profile.user.public_repos} public repositories. Now say what you do, in your own words.` })
    } catch (e) {
      if (stop.signal.aborted) return
      if (!(e instanceof GitHubError)) throw e
      setMessage({ tone: 'bad', text: e.message })
    } finally {
      if (running.current === stop) setWaiting(false)
    }
  }, [])

  useEffect(() => {
    const parse = (s: string | null | undefined) => {
      try {
        return s ? readPortfolio(JSON.parse(s)) : null
      } catch {
        return null
      }
    }
    let kept: Portfolio | null = null
    try {
      kept = parse(localStorage.getItem(STORE))
    } catch {
      /* Storage is blocked: start with the example. */
    }
    if (kept) (setP(kept), (latest.current = kept))
    const given = readShare(['user', 'draft'] as const)
    const draft = parse(given?.draft)
    if (draft) {
      setBefore(kept)
      change(draft)
      setMessage({ tone: 'good', text: 'This draft came from a link. Links leave out the photo.' })
      if (location.hash) history.replaceState(null, '', location.pathname)
    } else if (given?.user) void bring(given.user)
    else if (!kept) tour.start()
    window.addEventListener('pagehide', flush)
    return () => {
      window.removeEventListener('pagehide', flush)
      running.current?.abort()
      flush()
    }
  }, [])

  const save = async () => {
    const site = latest.current
    const { families } = themeOf(site.theme)
    // Only alphabets that are in use get packed, so load exactly those first.
    const text = renderBody({ ...site, photo: '' }).replace(/<[^>]+>/g, ' ')
    await Promise.all(families.flatMap((f) => [400, 700].map((w) => document.fonts.load(`${w} 1em "${f}"`, text)))).catch(() => [])
    download('index.html', renderPage(site, await packFonts(families).catch(() => '')), 'text/html')
    setSaved(true)
    markUsed()
  }
  const photo = async (file: File | undefined) => {
    if (!file) return
    try {
      set({ photo: await packPhoto(file) })
      setMessage(null)
    } catch {
      setMessage({ tone: 'bad', text: `${file.name} is not a picture this browser can open. Try a JPEG or PNG.` })
    }
  }
  const load = async (file: File | undefined) => {
    if (!file) return
    try {
      const d = readPortfolio(JSON.parse(await file.text()))
      if (!d) return setMessage({ tone: 'bad', text: `${file.name} is not a draft. Choose a JSON file saved from this page.` })
      setBefore(latest.current)
      change(d)
      setMessage({ tone: 'good', text: `Opened ${file.name}.` })
    } catch {
      setMessage({ tone: 'bad', text: `${file.name} is not a JSON file this page can read.` })
    }
  }

  const login = p.links.map((l) => /^https:\/\/github\.com\/([a-z\d-]+)\/?$/i.exec(safeUrl(l.url))?.[1]).find(Boolean)
  const host = `${(login ?? (p.name.toLowerCase().normalize('NFKD').replace(/[^a-z\d]+/g, '-').replace(/^-+|-+$/g, '') || 'your-name')).toLowerCase()}.github.io`
  const example = p.name === EXAMPLE.name && p.projects[0]?.url === EXAMPLE.projects[0].url

  return (
    <ToolPage
      id="portfolio" headline="Your work deserves its own page." pitch="No account, no monthly fee to keep your page online, and no badge you have to pay to remove." band="#2a1463" demo={tour.on}
      privacy="Only the import asks GitHub. What you type stays in this browser." docs={<Docs />}
    >
      <div className="mb-5 flex flex-wrap items-end gap-x-8 gap-y-4">
        <form className="flex w-full max-w-md gap-2" onSubmit={(e: FormEvent) => (e.preventDefault(), void bring(account))}>
          <input aria-label="GitHub username" value={account} onChange={(e) => setAccount(e.target.value)} placeholder="GitHub username" spellCheck={false} autoComplete="off" autoCapitalize="off" className="field h-12 min-w-0 flex-1 px-4 text-base font-semibold" />
          <button type="submit" className="btn on-stage h-12 px-5 text-base font-bold" disabled={waiting}>{waiting ? 'Reading…' : 'Build my page'}</button>
        </form>
        <div role="group" aria-label="Theme" className="flex flex-wrap gap-2">
          {THEMES.map((t) => (
            <button key={t.id} type="button" aria-pressed={theme === t.id} title={t.hint} onClick={() => set({ theme: t.id, color: '' })} className="swatch">
              <span aria-hidden="true" style={{ background: t.paper, color: t.id === 'console' ? t.color : '#111418', fontFamily: `'${t.families[0]}'`, borderColor: t.color }}>Aa</span>{t.name}
            </button>
          ))}
        </div>
      </div>
      {message && (
        <div className="mb-4 max-w-3xl"><Note tone={message.tone}>{message.text}{before && message.tone === 'good' && <> <button type="button" className="font-semibold underline underline-offset-2" onClick={() => (change(before), setBefore(null), setMessage(null))}>Undo</button></>}</Note></div>
      )}

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[23rem_1fr]">
        <section className="panel max-lg:order-last" aria-label="Your details">
          <div className="lg:max-h-[41rem] lg:overflow-y-auto">
            <Group title="You" open>
              <Text label="Name" value={p.name} max={80} onChange={(name) => set({ name })} />
              <Text label="What you do" value={p.role} max={120} hint="Backend engineer who likes maps" onChange={(role) => set({ role })} />
              <Text label="About you" area value={p.about} max={3000} hint="Two or three sentences. What do you like working on?" onChange={(about) => set({ about })} />
              <Text label="Where you are" value={p.place} max={80} onChange={(place) => set({ place })} />
              <Text label="Email" value={p.email} max={120} hint="Shown on the page for anyone to see" onChange={(email) => set({ email })} />
              <div className="flex flex-wrap items-center gap-2">
                {p.photo && <img src={p.photo} alt="Your photo" width="44" height="44" className="size-11 rounded object-cover" />}
                <Pick label={p.photo ? 'Change photo' : 'Add a photo'} accept="image/*" onFile={photo} />
                {p.photo && <button type="button" className="btn" onClick={() => set({ photo: '' })}>Remove photo</button>}
              </div>
            </Group>
            <Group title={`Projects (${p.projects.length})`} open>
              <Rows items={p.projects} name="project" title={(x) => x.name} blank={blankProject} max={MAX.projects} onChange={(projects) => set({ projects })}>
                {(x, edit) => (
                  <>
                    <Text label="Project name" value={x.name} max={80} onChange={(name) => edit({ name })} />
                    <Text label="What it does, and for whom" area value={x.about} max={600} onChange={(about) => edit({ about })} />
                    <Text label="Link" value={x.url} max={500} bad={!!x.url.trim() && !safeUrl(x.url)} onChange={(url) => edit({ url })} />
                    <ListText label="Made with" value={x.tags} max={MAX.tags} onChange={(tags) => edit({ tags })} />
                    {x.stars > 0 && <button type="button" className="btn" onClick={() => edit({ stars: 0 })}>Hide {x.stars.toLocaleString('en-US')} stars</button>}
                  </>
                )}
              </Rows>
            </Group>
            <Group title={`Skills (${p.skills.length})`}><ListText label="Skills, separated by commas" area value={p.skills} max={MAX.skills} onChange={(skills) => set({ skills })} /></Group>
            <Group title={`Experience (${p.jobs.length})`}>
              <Rows items={p.jobs} name="job" title={(x) => [x.title, x.place].filter(Boolean).join(', ')} blank={blankJob} max={MAX.jobs} onChange={(jobs) => set({ jobs })}>
                {(x, edit) => (
                  <>
                    <Text label="Job title" value={x.title} max={100} onChange={(title) => edit({ title })} />
                    <Text label="Where" value={x.place} max={100} onChange={(place) => edit({ place })} />
                    <Text label="When" value={x.when} max={60} hint="2022 to now" onChange={(when) => edit({ when })} />
                    <Text label="What changed because of you" area value={x.about} max={1000} onChange={(about) => edit({ about })} />
                  </>
                )}
              </Rows>
            </Group>
            <Group title={`Links (${p.links.length})`}>
              <Rows items={p.links} name="link" title={(x) => x.label} blank={() => ({ label: '', url: '' })} max={MAX.links} onChange={(links) => set({ links })}>
                {(x, edit) => (
                  <>
                    <Text label="Text" value={x.label} max={40} onChange={(label) => edit({ label })} />
                    <Text label="Address" value={x.url} max={500} bad={!!x.url.trim() && !safeUrl(x.url)} onChange={(url) => edit({ url })} />
                  </>
                )}
              </Rows>
            </Group>
            <Group title="Colour and credit">
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <label className="flex items-center gap-2">Main colour<input type="color" className="h-9 w-14 rounded border border-line bg-panel p-0.5" value={p.color || themeOf(p.theme).color} onChange={(e) => set({ color: e.target.value })} /></label>
                {p.color && <button type="button" className="btn" onClick={() => set({ color: '' })}>Use the theme's colour</button>}
              </div>
              <p className="text-sm text-soft">Text on it stays readable whatever you pick.</p>
              <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-0.5 size-4 accent-(--accent)" checked={p.credit} onChange={(e) => set({ credit: e.target.checked })} />Add a small "Made with OpenUtils" line. It is off unless you want it.</label>
            </Group>
          </div>
        </section>

        <div className="min-w-0">
          <div ref={stage} className="window">
            <div className="flex min-h-12 flex-wrap items-center gap-2 border-b border-line bg-sunk px-3 py-1.5">
              <p className="mr-auto min-w-0 truncate rounded bg-panel px-3 py-1 text-sm text-soft">{host}</p>
              <button type="button" className="btn" aria-pressed={phone} onClick={() => setPhone(!phone)}>{phone ? 'Show wide' : 'Show on a phone'}</button>
              <button type="button" className="btn max-sm:hidden" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : stage.current?.requestFullscreen())?.catch(() => {})}>Full screen</button>
              <button type="button" className="btn btn-main" onClick={() => void save()}>Download website</button>
            </div>
            <iframe ref={frame} title="Preview of your website" srcDoc={FIRST} sandbox="allow-same-origin" onLoad={() => paint(showing.current)} className={`mx-auto block h-[38rem] w-full bg-white transition-[max-width] duration-300 ${phone ? 'max-w-[390px]' : 'max-w-[200rem]'}`} />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button type="button" className="btn" onClick={() => (download('portfolio-draft.json', JSON.stringify(p, null, 2), 'application/json'), markUsed())}>Save draft</button>
            <Pick label="Open draft" accept=".json,application/json" onFile={load} />
            <ShareButton state={() => ({ draft: JSON.stringify({ ...p, photo: '' }) })} />
            {example && <p className="text-sm">{EXAMPLE.name} is not a real person. Type over anything.</p>}
          </div>
          {saved && (
            <section className="panel mt-5 p-5" aria-label="Put it online">
              <h2 className="text-xl font-bold">Your site is one file. Here is how to put it online for free.</h2>
              <ol className="mt-3 list-decimal space-y-2 pl-5 leading-relaxed">
                <li><a className="font-semibold text-accent underline underline-offset-2" href={`https://github.com/new?name=${encodeURIComponent(host)}`} target="_blank" rel="noopener">Create a public repository on GitHub</a> called <code className="font-mono break-all">{host}</code>.{!login && ' The first part has to be your own GitHub username.'}</li>
                <li>Choose "uploading an existing file" and drop in the <code className="font-mono">index.html</code> you just downloaded.</li>
                <li>Commit it, wait a few minutes, then open <code className="font-mono break-all">https://{host}</code>.</li>
              </ol>
              <p className="mt-3 text-sm text-soft">Any other web host works too. To change the page later, edit it here, download it again and replace the file.</p>
            </section>
          )}
        </div>
      </div>
    </ToolPage>
  )
}

const Group = ({ title, open, children }: { title: string; open?: boolean; children: ReactNode }) => (
  <details open={open} className="border-b border-line last:border-0">
    <summary className="flex min-h-12 items-center px-4 font-bold -outline-offset-2 hover:bg-sunk">{title}</summary>
    <div className="space-y-3 px-4 pt-1 pb-5">{children}</div>
  </details>
)

function Text({ label, value, onChange, max, hint, area, bad }: { label: string; value: string; onChange: (v: string) => void; max: number; hint?: string; area?: boolean; bad?: boolean }) {
  const props = { value, maxLength: max, placeholder: hint, 'aria-invalid': bad || undefined, onChange: (e: { target: { value: string } }) => onChange(e.target.value) }
  return (
    <label className="block">
      <span className="mb-1 block text-sm text-soft">{label}</span>
      {area ? <textarea {...props} rows={3} className="field block w-full resize-y py-2 leading-relaxed [field-sizing:content]" /> : <input {...props} className="field w-full" />}
      {bad && <span className="mt-1 block text-sm text-bad">This is not a web address, so it will not be a link.</span>}
    </label>
  )
}

/** A list typed as text. It keeps what is being typed, so a comma at the end is not swallowed. */
function ListText({ label, value, onChange, max, area }: { label: string; value: string[]; onChange: (v: string[]) => void; max: number; area?: boolean }) {
  const [text, setText] = useState(value.join(', '))
  const same = splitList(text, max).join('\n') === value.join('\n')
  return <Text label={label} area={area} value={same ? text : value.join(', ')} max={2000} onChange={(t) => (setText(t), onChange(splitList(t, max)))} />
}

const Pick = ({ label, accept, onFile }: { label: string; accept: string; onFile: (f: File | undefined) => void }) => (
  <label className="btn cursor-pointer focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-(--accent)">
    {label}
    <input type="file" accept={accept} className="sr-only" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = '' }} />
  </label>
)

function Rows<T extends object>({ items, name, title, blank, max, onChange, children }: {
  items: T[]; name: string; title: (x: T) => string; blank: () => T; max: number; onChange: (v: T[]) => void; children: (x: T, edit: (part: Partial<T>) => void) => ReactNode
}) {
  const [open, setOpen] = useState(-1)
  const swap = (i: number, j: number) => {
    const next = [...items]
    ;[next[i], next[j]] = [next[j], next[i]]
    onChange(next)
    if (open === i) setOpen(j)
    else if (open === j) setOpen(i)
  }
  return (
    <>
      <ul className="divide-y divide-line rounded-md border border-line">
        {items.map((x, i) => {
          const label = title(x) || `Unnamed ${name}`
          return (
            <li key={i}>
              <div className="flex items-center gap-1 pr-1.5">
                <button type="button" aria-expanded={open === i} onClick={() => setOpen(open === i ? -1 : i)} className="min-h-10 min-w-0 flex-1 truncate px-3 text-left text-sm font-semibold -outline-offset-2 hover:bg-sunk">{label}</button>
                <button type="button" className="size-8 rounded text-soft hover:bg-sunk hover:text-ink disabled:opacity-30" aria-label={`Move ${label} up`} disabled={!i} onClick={() => swap(i, i - 1)}>↑</button>
                <button type="button" className="size-8 rounded text-soft hover:bg-sunk hover:text-ink disabled:opacity-30" aria-label={`Move ${label} down`} disabled={i === items.length - 1} onClick={() => swap(i, i + 1)}>↓</button>
              </div>
              {open === i && (
                <div className="space-y-3 border-t border-line p-3">
                  {children(x, (part) => onChange(items.map((y, j) => (j === i ? { ...y, ...part } : y))))}
                  <button type="button" className="btn" onClick={() => (onChange(items.filter((_, j) => j !== i)), setOpen(-1))}>Remove {name}</button>
                </div>
              )}
            </li>
          )
        })}
        {!items.length && <li className="px-3 py-2.5 text-sm text-soft">None yet, so this part of the page is left out.</li>}
      </ul>
      <button type="button" className="btn" disabled={items.length >= max} onClick={() => (onChange([...items, blank()]), setOpen(items.length))}>Add a {name}</button>
    </>
  )
}

function Docs() {
  return (
    <>
      <h2>What you get</h2>
      <p>
        One file called <code>index.html</code>, with the design, fonts and photo inside. It has no scripts, loads nothing from other sites and does not
        track anyone. It is plain HTML and CSS, so you can open it in an editor and change whatever you like.
      </p>
      <h2>What the import reads</h2>
      <p>
        Your public name, photo, bio, location, website and repositories. Forks and archived projects are left out, and the six strongest of the rest are
        suggested first, by stars, description and how recently they changed. GitHub does not know your job history, so that part stays empty until you fill it in.
        Nothing is written to your GitHub account.
      </p>
      <h2>Where is my draft kept?</h2>
      <p>
        In this browser, on this device. Save a draft file to continue somewhere else. A share link holds everything except the photo, after the <code>#</code>, which
        browsers do not send to servers.
      </p>
      <h2>A portfolio people remember</h2>
      <ul>
        <li>Show three or four projects you would enjoy talking about, not all of them.</li>
        <li>Say who each one is for and what it changed. The language it is written in comes second.</li>
        <li>Put the strongest one first. The Poster theme gives it the most room.</li>
        <li>Write "about you" the way you would say it out loud.</li>
        <li>An email address on a public page attracts spam. A link to a profile where people can message you also works.</li>
      </ul>
    </>
  )
}
