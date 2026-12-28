import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Shell, Title } from '../../components/Layout'
import { toolById, type View } from '../../site'
import { Thanks, useThanks } from '../../components/Support'
import { CopyButton, Note } from '../../components/ui'
import { readShare } from '../../lib/share'
import { recall, remember } from './cache'
import { drawCard } from './card'
import { EXAMPLE } from './example'
import { fetchProfile, GitHubError, readName, type Profile } from './github'
import { GUIDES } from './guides'
import { advice, analyze, highlights, plural, type Report } from './report'
import './rings.css'
import { Trunk } from './Trunk'
import { Widget } from './WidgetMaker'

const TRY = ['torvalds', 'sindresorhus', 'yyx990803']
const short = (n: number) => (n < 10_000 ? n.toLocaleString('en-US') : Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(n))
const date = (s: string) => new Date(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })

export default function GitHubProfileAnalyzer({ view }: { view?: View }) {
  const [profile, setProfile] = useState<Profile>(EXAMPLE)
  const [text, setText] = useState('')
  const [waiting, setWaiting] = useState('')
  const [problem, setProblem] = useState('')
  const [only, setOnly] = useState('')
  const box = useRef<HTMLInputElement>(null)
  const running = useRef<AbortController>(undefined)
  const thanks = useThanks()
  const report = useMemo(() => analyze(profile), [profile])
  const example = profile === EXAMPLE
  const { user } = profile

  const open = useCallback(async (input: string) => {
    const name = readName(input)
    if (!name) return setProblem(input.trim() ? 'A GitHub username has only letters, numbers and single hyphens, such as torvalds.' : 'Type a GitHub username first.')
    running.current?.abort()
    const stop = (running.current = new AbortController())
    setProblem('')
    setText(name)
    try {
      let p = recall(name)
      if (!p) {
        setWaiting(name)
        p = await fetchProfile(name, Date.now, (...a) => fetch(...a), stop.signal)
        remember(name, p)
      }
      if (stop.signal.aborted) return
      setOnly('')
      setProfile(p)
      history.replaceState(null, '', `#user=${p.user.login}`)
    } catch (e) {
      if (stop.signal.aborted) return
      if (!(e instanceof GitHubError)) throw e
      setProblem(e.message)
    } finally {
      if (running.current === stop) setWaiting('')
    }
  }, [])

  useEffect(() => {
    const fromAddress = () => {
      const m = /^#user=([\w-]+)$/.exec(location.hash)
      if (m) open(m[1])
      return !!m
    }
    if (!fromAddress()) {
      const given = readShare(['user'] as const)?.user
      if (given) open(given)
    }
    window.addEventListener('hashchange', fromAddress)
    return () => {
      window.removeEventListener('hashchange', fromAddress)
      running.current?.abort()
    }
  }, [open])

  const saveImage = async () => {
    const url = URL.createObjectURL(await drawCard(profile, report))
    const a = document.createElement('a')
    a.href = url
    a.download = `${user.login}-rings.png`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    thanks.show()
  }

  const widget = (
    <Widget key={profile.user.login} start={view ? 'new' : 'long'} profile={profile} report={report} example={example} onCopied={thanks.show}
      onType={() => { box.current?.scrollIntoView({ block: 'center' }); box.current?.focus({ preventScroll: true }) }} />
  )
  return (
    <Shell current="github" view={view}>
      <section aria-label={(view ?? toolById('github')).name} className="grove">
        <div className="mx-auto grid max-w-[92rem] grid-cols-1 items-center gap-x-12 gap-y-8 px-4 py-8 sm:px-6 lg:min-h-[calc(100dvh-4rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
          <div>
            <Title page={view ?? toolById('github')} className="text-sm text-soft" />
            {example ? (
              <>
                <p className="mt-3 text-5xl leading-[1.02] font-extrabold tracking-tight text-balance sm:text-6xl">{view?.headline ?? 'Code grows in rings. See yours.'}</p>
                <p className="mt-5 max-w-lg text-lg leading-relaxed text-soft">{view?.lead ?? 'Each ring is a year on GitHub. Each dot is a project, placed by the month it began. Type a username and watch it grow.'}</p>
              </>
            ) : (
              <div className="mt-4 flex items-center gap-4">
                <img src={user.avatar_url} alt="" width="84" height="84" referrerPolicy="no-referrer" className="size-21 rounded-full bg-sunk" />
                <div className="min-w-0">
                  <p className="text-4xl leading-tight font-extrabold tracking-tight break-words">{user.name || user.login}</p>
                  <a className="text-soft underline underline-offset-2 hover:text-ink" href={user.html_url} target="_blank" rel="noopener">@{user.login}</a>
                </div>
              </div>
            )}
            <form className="mt-7 flex max-w-lg gap-2" onSubmit={(e) => (e.preventDefault(), open(text))}>
              <input ref={box} aria-label="GitHub username" value={text} onChange={(e) => setText(e.target.value)} onFocus={(e) => e.target.select()} placeholder="username" spellCheck={false} autoComplete="off" autoCapitalize="off" className="field h-14 min-w-0 flex-1 px-4 text-lg font-semibold" />
              <button type="submit" className="btn btn-main h-14 px-6 text-base font-bold" disabled={!!waiting}>{waiting ? 'Reading…' : view ? 'Make my widget' : 'Read the rings'}</button>
            </form>
            <div className="mt-3 max-w-lg text-sm text-soft" role="status">
              {problem ? <Note tone="bad">{problem}</Note> : waiting ? `Asking GitHub about ${waiting}` : ''}
            </div>
            <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-soft">
              Or try {TRY.map((t) => <button key={t} type="button" className="min-h-8 font-semibold text-ink underline decoration-line underline-offset-4 hover:decoration-ink" onClick={() => open(t)}>{t}</button>)}
            </p>
            {!(view && example) && <Facts report={report} followers={user.followers} />}
            {!view && <div className="mt-6">
              <div role="group" aria-label="Show one language" className="flex flex-wrap gap-1.5">
                {report.languages.map((l) => (
                  <button key={l.name} type="button" aria-pressed={only === l.name} onClick={() => setOnly(only === l.name ? '' : l.name)} className="flex min-h-9 items-center gap-2 rounded-md border border-line px-3 text-sm font-medium hover:border-soft aria-pressed:border-ink aria-pressed:bg-sunk">
                    <span aria-hidden="true" className="size-2.5 rounded-full" style={{ background: l.color }} />{l.name}
                  </button>
                ))}
              </div>
            </div>}
            <div className="mt-7 flex flex-wrap items-center gap-2">
              {example ? <p className="text-sm text-soft">{view ? 'The people in the examples are made up.' : `This is an example. ${user.name} is not a real person.`}</p> : (
                <>
                  {view ? <a className="btn min-h-11 px-4" href={`${toolById('github').path}#user=${user.login}`}>See the full report</a> : <a className="btn btn-main min-h-11 px-4 font-bold" href="#widget" onClick={(e) => (e.preventDefault(), document.getElementById('widget')!.scrollIntoView({ behavior: 'smooth' }))}>Add to my GitHub profile</a>}
                  <button type="button" className="btn min-h-11 px-4" onClick={saveImage}>Save as picture</button>
                  <CopyButton className="btn min-h-11 px-4" text={() => `${location.origin}${location.pathname}#user=${user.login}`} label="Copy link" onCopied={thanks.show} />
                </>
              )}
            </div>
          </div>
          {view ? widget : <Trunk login={user.login} report={report} only={only} waiting={!!waiting} />}
        </div>
        {thanks.open && <Thanks title="Ready to share" name="GitHub Profile Analyzer" onClose={thanks.close} />}
      </section>
      {view ? (
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="prose-tool mt-20 max-w-2xl">{GUIDES[view.path]}</div>
        </div>
      ) : (
        <>
          <Highlights report={report} />
          <section id="widget" aria-label="Widget for your GitHub profile" className="grove mt-16 scroll-mt-4">
            <div className="mx-auto grid max-w-7xl grid-cols-1 items-start gap-x-14 gap-y-8 px-4 py-14 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
              <div className="lg:sticky lg:top-8">
                <h2 className="text-4xl leading-[1.05] font-extrabold tracking-tight text-balance sm:text-5xl">Wear your work on your profile.</h2>
                <p className="mt-4 max-w-md text-lg leading-relaxed text-soft">A living picture for your GitHub README. Six designs, so a first project looks as good as a long career. It grows when you do.</p>
              </div>
              {widget}
            </div>
          </section>
          <Details profile={profile} report={report} />
        </>
      )}
    </Shell>
  )
}

function Facts({ report, followers }: { report: Report; followers: number }) {
  const facts = [[short(report.stars), 'stars earned'], [short(report.own.length), 'repositories'], [String(report.years.length), report.years.length === 1 ? 'year' : 'years'], [short(followers), 'followers']]
  return (
    <dl className="mt-7 flex flex-wrap gap-x-8 gap-y-4">
      {facts.map(([n, what]) => <div key={what} className="flex flex-col-reverse"><dt className="text-sm text-soft">{what}</dt><dd className="text-3xl font-extrabold tracking-tight">{n}</dd></div>)}
    </dl>
  )
}

function Highlights({ report }: { report: Report }) {
  const found = highlights(report)
  if (!found.length) return null
  return (
    <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6">
      <h2 className="text-2xl font-extrabold tracking-tight">What the rings say</h2>
      <ul className="mt-6 grid grid-cols-[repeat(auto-fit,minmax(min(15rem,100%),1fr))] gap-x-10 gap-y-8">
        {found.map((h) => <li key={h.title}><p className="text-2xl leading-tight font-extrabold tracking-tight text-accent wrap-anywhere">{h.title}</p><p className="mt-2 leading-relaxed text-soft wrap-anywhere">{h.text}</p></li>)}
      </ul>
    </section>
  )
}

function Details({ profile, report }: { profile: Profile; report: Report }) {
  const { user } = profile
  const tips = advice(report.checks)
  const [day, setDay] = useState<number | null>(null)
  const most = Math.max(1, ...report.days.map((d) => d.count))
  const biggest = Math.max(1, ...report.kinds.map((k) => k.count))
  const shown = day === null ? null : report.days[day]
  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6">
      {report.partial && <div className="pt-8"><Note tone="info">{user.login} has {plural(user.public_repos, 'public repository', 'public repositories')}. This report covers {report.own.length + report.forks}: the most recent and the most starred.</Note></div>}

      <section aria-label="Profile score" className="grid gap-x-16 gap-y-8 pt-16 lg:grid-cols-[20rem_1fr]">
        <div>
          <h2 className="text-lg font-bold">Profile score</h2>
          <p className="mt-1 text-8xl leading-none font-extrabold tracking-tighter">{report.score}</p>
          <p className="mt-3 leading-relaxed text-soft">Out of 100. It measures how clearly a profile presents its work, not how good the person is. Every point is explained here.</p>
        </div>
        <ul className="divide-y divide-line border-y border-line">
          {report.checks.map((c) => (
            <li key={c.name} className="grid items-center gap-x-6 gap-y-1.5 py-3 sm:grid-cols-[11rem_1fr_4.5rem]">
              <span className="font-semibold">{c.name}</span>
              <span>
                <span className="block h-2 overflow-hidden rounded-full bg-wash"><span className="block h-full rounded-full bg-accent" style={{ width: `${(c.points / c.max) * 100}%` }} /></span>
                <span className="mt-1.5 block text-sm text-soft">{c.why}</span>
              </span>
              <span className="font-mono text-sm sm:text-right">{c.points} of {c.max}</span>
            </li>
          ))}
        </ul>
      </section>

      {!!tips.length && (
        <section className="pt-14">
          <h2 className="text-2xl font-extrabold tracking-tight">What would raise it most</h2>
          <ol className="mt-5 grid gap-x-10 gap-y-6 md:grid-cols-3">
            {tips.map((t) => <li key={t.name} className="border-t-2 border-accent pt-3"><p className="font-bold">{t.name}, up to {t.max - t.points} more</p><p className="mt-1 leading-relaxed text-soft">{t.tip}</p></li>)}
          </ol>
        </section>
      )}

      {!!report.top.length && (
        <section className="pt-16">
          <h2 className="text-2xl font-extrabold tracking-tight">Best-known projects</h2>
          <ul className="mt-5 divide-y divide-line border-y border-line">
            {report.top.map((r) => (
              <li key={r.id} className="grid gap-x-8 gap-y-1 py-4 md:grid-cols-[16rem_1fr_12rem]">
                {r.html_url ? <a className="font-bold break-words text-accent underline-offset-2 hover:underline" href={r.html_url} target="_blank" rel="noopener">{r.name}</a> : <span className="font-bold">{r.name}</span>}
                <span className="line-clamp-2 text-soft">{r.description ?? 'No description'}</span>
                <span className="text-sm md:text-right"><strong>{r.stargazers_count.toLocaleString('en-US')}</strong> <span className="text-soft">stars{r.language && `, ${r.language}`}</span></span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-x-16 gap-y-12 pt-16 lg:grid-cols-2">
        <section>
          <h2 className="text-2xl font-extrabold tracking-tight">Languages</h2>
          <p className="mt-1 text-sm text-soft">By the main language of each repository</p>
          {report.languages.length ? <ul className="mt-5 space-y-3">{report.languages.map((l) => <Bar key={l.name} name={l.name} value={`${Math.round(l.share * 100)}%`} title={plural(l.count, 'repository', 'repositories')} size={l.share / report.languages.reduce((m, x) => Math.max(m, x.share), 0)} />)}</ul> : <p className="mt-5 text-soft">GitHub has not detected a language in these repositories.</p>}
        </section>
        <section>
          <h2 className="text-2xl font-extrabold tracking-tight">Recent public activity</h2>
          {report.days.length ? (
            <>
              <p className="mt-1 text-sm text-soft" aria-live="off">{shown ? <><strong className="text-ink">{shown.count}</strong> on {date(shown.date)}</> : `${plural(report.kinds.reduce((n, k) => n + k.count, 0), 'event')} since ${date(report.days[0].date)}`}</p>
              <div className="mt-5 flex h-28 items-end border-b border-line" onPointerLeave={() => setDay(null)}>
                {report.days.map((d, i) => (
                  <div key={d.date} className="flex h-full min-w-0 flex-1 items-end justify-center px-px" onPointerEnter={() => setDay(i)}>
                    <div className={`w-full max-w-6 rounded-t ${day === i ? 'bg-ink' : 'bg-accent'}`} style={{ height: d.count ? `max(3px, ${(d.count / most) * 100}%)` : 0 }} />
                  </div>
                ))}
              </div>
              <p className="mt-1.5 flex justify-between text-sm text-soft"><span>{date(report.days[0].date)}</span><span>{date(report.days.at(-1)!.date)}</span></p>
              <ul className="mt-5 space-y-3">{report.kinds.slice(0, 5).map((k) => <Bar key={k.name} name={k.name} value={k.count.toLocaleString('en-US')} size={k.count / biggest} />)}</ul>
            </>
          ) : <p className="mt-5 text-soft">No recent public activity.</p>}
        </section>
      </div>

      <details className="mt-14 border-y border-line py-3">
        <summary className="min-h-8 font-semibold">Every year in a table</summary>
        <div className="overflow-x-auto">
          <table className="mt-3 w-full text-left text-sm">
            <thead className="text-soft"><tr><th className="py-2 pr-4 font-medium">Year</th><th className="py-2 pr-4 font-medium">New repositories</th><th className="py-2 pr-4 font-medium">Stars they have now</th><th className="py-2 font-medium">Best known</th></tr></thead>
            <tbody>
              {[...report.years].reverse().map((y) => (
                <tr key={y.year} className="border-t border-line"><th className="py-2 pr-4 font-semibold">{y.year}</th><td className="py-2 pr-4">{y.repos.length}</td><td className="py-2 pr-4">{y.stars.toLocaleString('en-US')}</td><td className="py-2 break-words">{[...y.repos].sort((a, b) => b.stargazers_count - a.stargazers_count)[0]?.name ?? ''}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>

      <div className="prose-tool mt-20 max-w-2xl">
        <h2>How to read the rings</h2>
        <p>The first year is in the middle and this year is the bark. A ring is wider in years with more new repositories. January is at the top and the year runs clockwise. Bigger dots have more stars, on a scale where ten times the stars adds the same amount each time.</p>
        <h2>What is counted</h2>
        <p>Public repositories the account owns. Forks are left out of every number, so nobody gets credit for someone else's stars. Deleted and private work does not show.</p>
        <h2>Which statistics you get</h2>
        <p>The report shows repositories, stars, forks, top languages, the years an account has been active and its best-known projects. Every point of the score is listed with its reason, so you can see what to improve on your own profile. When you like what you see, turn it into a <a href="/github-profile-widget">stats card for your README</a>.</p>
        <h2>Why there is no contribution calendar</h2>
        <p>GitHub only gives that out to apps you sign in to. This page asks for no sign-in, so it shows what is public: the last 300 events at most, from the last 90 days.</p>
        <h2>Where the data goes</h2>
        <p>Your browser asks GitHub directly and works out the report itself, so what you look up never reaches a server of ours. The widget is the exception: GitHub loads that picture from our server, which reads the same public numbers for the username in its address. Reports stay in this tab for an hour, because GitHub limits how often one network can ask.</p>
      </div>
    </div>
  )
}

function Bar({ name, value, size, title }: { name: string; value: string; size: number; title?: string }) {
  return (
    <li className="grid grid-cols-[9rem_1fr] items-center gap-4 text-sm" title={title}>
      <span className="break-words">{name}</span>
      <span className="flex items-center gap-2"><span className="h-4 rounded-r bg-accent" style={{ width: `${Math.max(1, size * 82)}%` }} /><span className="font-semibold">{value}</span></span>
    </li>
  )
}
