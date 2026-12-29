import { useEffect, useRef, useState } from 'react'
import { Shell } from '../components/Layout'
import { openTool } from '../lib/share'
import { site, toolById, tools, views } from '../site'
import type { Answer } from './detect'
import { EXAMPLES, FIRST } from './examples'

const TONE = { good: 'bg-[#7fe0b0]', warn: 'bg-[#ffd479]', bad: 'bg-[#ff9d94]' }

function AskAnything() {
  const [text, setText] = useState(EXAMPLES[0].text)
  const [answer, setAnswer] = useState<Answer | null>(FIRST)
  const touched = useRef(false)
  useEffect(() => {
    if (!touched.current) return
    let live = true
    const t = setTimeout(async () => {
      const { detect } = await import('./detect')
      if (live) setAnswer(detect(text, Date.now(), Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'))
    }, 120)
    return () => {
      live = false
      clearTimeout(t)
    }
  }, [text])
  const put = (s: string) => {
    touched.current = true
    setText(s)
  }
  return (
    <div className="min-w-0">
      <div className="overflow-hidden rounded-xl bg-[#071733] shadow-[0_30px_80px_#00102e80] ring-1 ring-white/20 focus-within:ring-2 focus-within:ring-white">
        <textarea
          aria-label="Paste anything" value={text} spellCheck={false} autoCapitalize="off" autoComplete="off"
          onChange={(e) => put(e.target.value)} onFocus={(e) => !touched.current && e.target.select()}
          placeholder="JSON, a token, a query, a schedule, a pattern, some notes…"
          className="block h-52 w-full resize-none bg-transparent p-5 font-mono text-[15px] leading-relaxed text-white outline-none placeholder:text-[#9db7df]"
        />
        <div className="min-h-44 border-t border-white/15 bg-[#0b2149] p-5" aria-live="polite">
          {answer ? (
            <div key={answer.headline} className="answer">
              <p className="flex items-baseline gap-3 text-xl font-bold text-white">
                <span aria-hidden="true" className={`size-2.5 shrink-0 rounded-full ${TONE[answer.tone]}`} />
                <span className="min-w-0 break-words">{answer.headline}</span>
              </p>
              <p className="mt-1.5 line-clamp-3 leading-relaxed break-words text-[#c3d5f0]">{answer.detail}</p>
              <button type="button" className="mt-4 min-h-10 rounded-md bg-white px-4 text-sm font-bold text-[#0a2c63] hover:bg-[#dcecfd]" onClick={() => openTool(toolById(answer.tool).path, answer.state)}>
                Open in {toolById(answer.tool).name}
              </button>
            </div>
          ) : <p className="text-[#c3d5f0]">Paste something above, or try one of the examples.</p>}
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Examples">
        {EXAMPLES.map((x) => (
          <button key={x.name} type="button" aria-pressed={x.text === text} onClick={() => put(x.text)}
            className="min-h-9 rounded-md px-3 text-sm font-medium text-white ring-1 ring-white/40 hover:bg-white/15 aria-pressed:bg-white aria-pressed:text-[#0a2c63]">{x.name}</button>
        ))}
      </div>
    </div>
  )
}

export default function Home() {
  return (
    <Shell>
      <section className="hero text-white">
        <div className="mx-auto grid max-w-7xl items-center gap-x-14 gap-y-10 px-4 py-14 sm:px-6 lg:min-h-[calc(100dvh-6rem)] lg:grid-cols-[1fr_1.05fr] lg:py-16">
          <div>
            <h1 className="mb-4 text-lg font-semibold text-[#dbe9ff]">Free online developer tools</h1>
            <p className="text-[2.3rem] leading-[1.04] font-extrabold tracking-tight sm:text-6xl lg:text-5xl xl:text-[3.5rem]"><span className="block">Paste something in.</span> <span className="block">Get an answer out.</span></p>
            <p className="mt-6 max-w-md text-lg leading-relaxed text-[#dbe9ff]">
              Try it here. This box works out what you pasted and tells you what matters. Twelve free tools for web development and coding take it from there, all in your browser.
            </p>
          </div>
          <AskAnything />
        </div>
      </section>
      <div className="mx-auto max-w-7xl px-4 pt-16 sm:px-6">
        <h2 className="mb-6 text-3xl font-extrabold tracking-tight">Twelve free developer tools and utilities, no sign-up</h2>
        <ul className="border-t border-line">
          {tools.map((t) => (
            <li key={t.id} className="border-b border-line">
              <a href={t.path} className="group -mx-4 grid gap-x-8 gap-y-3 px-4 py-6 hover:bg-panel md:grid-cols-[13rem_1fr] lg:grid-cols-[15rem_1fr_1fr]">
                <h3 className="text-xl font-bold group-hover:text-accent">{t.name}</h3>
                <p className="leading-relaxed text-soft">{t.lead} <span className="block text-sm first-letter:uppercase">{t.what}</span></p>
                <div className="min-w-0 font-mono text-sm md:col-start-2 lg:col-start-3">
                  <p className="break-words text-soft">{t.sample[0]}</p>
                  <p className="mt-1 break-words text-accent">{t.sample[1]}</p>
                </div>
              </a>
              {views.some((v) => v.tool === t.id) && (
                <p className="-mt-2 flex flex-wrap gap-x-5 pb-5 text-sm font-medium md:pl-[15rem] lg:pl-[17rem]">
                  {views.filter((v) => v.tool === t.id).map((v) => <a key={v.path} href={v.path} className="py-1.5 underline decoration-line underline-offset-4 hover:text-accent">{v.name}</a>)}
                </p>
              )}
            </li>
          ))}
        </ul>
        <div className="mt-16 grid gap-x-16 gap-y-12 lg:grid-cols-2">
          <section className="prose-tool max-w-2xl">
            <h2>Your input stays with you</h2>
            <p>
              People paste production tokens and customer data into tools like these. A security policy stops scripts
              from connecting to any other site. One page needs an exception: GitHub Profile Analyzer, which may only ask GitHub. You can check it in your browser's network panel
              or <a href={site.repo}>read the code</a>. Markdown Studio also loads pictures your document links to.
            </p>
            <p>
              Share links keep their contents after the <code>#</code>, a part of the address that browsers do not send to servers.
            </p>
          </section>
          <section className="prose-tool max-w-2xl">
            <h2>Built in the open, by one developer</h2>
            <p>
              Every tool is free and complete. {site.supportUrl ? <>If one saves you time, you can <a href={site.supportUrl}>buy me a coffee</a> or <a href={site.sponsorUrl}>sponsor the work on GitHub</a>. That pays for the next one.</> : <>If one saves you time, <a href={site.repo}>a star on GitHub</a> helps other people find it.</>}
            </p>
            <p>
              Something missing? <a href={`${site.repo}/issues/new/choose`}>Open an issue</a> with the job you were trying to do, or see what is
              next on the <a href={`${site.repo}#roadmap`}>roadmap</a>.
            </p>
          </section>
        </div>
      </div>
    </Shell>
  )
}
