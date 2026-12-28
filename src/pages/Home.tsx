import { Shell } from '../components/Layout'
import { site, tools } from '../site'

export default function Home() {
  return (
    <Shell>
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="max-w-3xl py-14 sm:py-20">
          <h1 className="text-4xl font-extrabold tracking-tight sm:text-6xl">Paste something in. Get an answer out.</h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-soft">
            Six free tools for the small jobs that interrupt real work. They run in your browser, need no account and are open source.
          </p>
        </div>
        <ul className="border-t border-line">
          {tools.map((t) => (
            <li key={t.id} className="border-b border-line">
              <a href={t.path} className="group -mx-4 grid gap-x-8 gap-y-3 px-4 py-6 hover:bg-panel md:grid-cols-[13rem_1fr] lg:grid-cols-[15rem_1fr_1fr]">
                <h2 className="text-xl font-bold group-hover:text-accent">{t.name}</h2>
                <p className="leading-relaxed text-soft">{t.lead}</p>
                <div className="min-w-0 font-mono text-sm md:col-start-2 lg:col-start-3">
                  <p className="break-words text-soft">{t.sample[0]}</p>
                  <p className="mt-1 break-words text-accent">{t.sample[1]}</p>
                </div>
              </a>
            </li>
          ))}
        </ul>
        <section className="prose-tool mt-16 max-w-2xl">
          <h2>Your input stays with you</h2>
          <p>
            People paste production tokens and customer data into tools like these. On every page except API Playground, a
            security policy tells your browser to block connections to any other site, so your input has nowhere to go. You can
            check it in your browser's network panel or <a href={site.repo}>read the code</a>.
          </p>
          <p>
            Share links keep their contents after the <code>#</code>, a part of the address that browsers do not send to servers.
          </p>
          <h2>Something missing?</h2>
          <p>
            <a href={`${site.repo}/issues/new/choose`}>Open an issue</a> with the job you were trying to do. The{' '}
            <a href={`${site.repo}#roadmap`}>roadmap</a> lists what is planned next.
          </p>
        </section>
      </div>
    </Shell>
  )
}
