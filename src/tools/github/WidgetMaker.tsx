import { useMemo, useState } from 'react'
import { CopyButton } from '../../components/ui'
import type { Profile } from './github'
import { STAGES, type Stage } from './example'
import { analyze, type Report } from './report'
import { Live } from './Live'
import { describe, draw, embed, LOOKS, named, pack, SIZES, suggest, unpack, type Look, type Snap, type Theme } from './widget'

function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-2">
      <span className="w-14 text-sm text-soft">{label}</span>
      <span className="flex rounded-md border border-line p-0.5">
        {options.map(([v, text]) => (
          <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)} className="min-h-9 rounded px-3 text-sm font-semibold text-soft hover:text-ink aria-pressed:bg-ink aria-pressed:text-(--bg)">{text}</button>
        ))}
      </span>
    </div>
  )
}

const picture = (s: Snap, look: Look, theme: Theme, score: boolean) => `data:image/svg+xml,${encodeURIComponent(draw(s, { look, theme, score }))}`

/** Builds the picture for a GitHub profile README and the code that shows it. */
export function Widget({ profile: given, report: read, example, start, onType, onCopied }: { profile: Profile; report: Report; example: boolean; /** Which made-up account to show first. */ start: Stage; onType: () => void; onCopied: () => void }) {
  const [stage, setStage] = useState(start)
  const profile = example ? STAGES[stage] : given
  const report = useMemo(() => (example ? analyze(profile) : read), [example, profile, read])
  const { user } = profile
  const [picked, setPicked] = useState<Look | null>(null)
  const [theme, setTheme] = useState<Theme | 'auto'>('auto')
  const [score, setScore] = useState(false)
  const [still, setStill] = useState(false)
  const [open, setOpen] = useState(false)
  const packed = useMemo(() => pack(report, profile.fetchedAt), [report, profile])
  const shown = useMemo(() => unpack(user.login, user.name || user.login, packed)!, [user, packed])
  const parts = useMemo(() => named(shown, report), [shown, report])
  const [near, setNear] = useState<Look | null>(null)
  const idea = suggest(shown)
  const look = picked ?? idea.look
  // Still pictures: six at once would be a lot of movement.
  const samples = useMemo(() => (Object.keys(LOOKS) as Look[]).map((l) => ({ look: l, src: picture(shown, l, 'dark', false).replace(/animation%3A/g, 'x%3A') })), [shown])
  const code = embed(user, packed, { look, theme, score, still })
  // It has a README of its own name when the profile already shows one.
  const has = profile.repos.some((r) => r.name.toLowerCase() === user.login.toLowerCase())
  const themes: Theme[] = theme === 'auto' ? ['light', 'dark'] : [theme]
  return (
    <div>
      {example && <div className="mb-4"><Choice label="Show" value={stage} onChange={(v) => { setStage(v); setPicked(null) }} options={[['new', 'Just started'], ['some', 'A few years in'], ['long', 'A long history']]} /></div>}
      <div role="group" aria-label="Design" className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {samples.map((x) => (
          <button key={x.look} type="button" aria-pressed={x.look === look} title={LOOKS[x.look].about} onClick={() => setPicked(x.look)} onPointerEnter={(e) => e.pointerType === 'mouse' && setNear(x.look)} onPointerLeave={() => setNear(null)} className="group rounded-lg border-2 border-line p-1.5 text-left transition-transform duration-200 hover:border-soft motion-safe:hover:-translate-y-1 aria-pressed:border-accent">
            <img src={near === x.look ? picture(shown, x.look, 'dark', false) : x.src} alt="" width="250" height="110" className="block aspect-[25/11] h-auto w-full rounded object-contain" />
            <span className="flex flex-wrap items-baseline justify-between gap-x-2 px-1 pt-1.5 text-sm font-semibold">{LOOKS[x.look].name}{x.look === idea.look && <span className="text-xs text-accent">{example ? 'Suggested' : 'Suggested for you'}</span>}</span>
          </button>
        ))}
      </div>
      <p className="mt-3 mb-4 text-sm text-soft" aria-live="polite">{look === idea.look ? idea.why : LOOKS[look].about}{look !== 'languages' && shown.repos > 0 && ' Point at the picture to see which is which.'}</p>
      <div className={`grid gap-3 ${look === 'rings' && themes.length > 1 ? 'grid-cols-2' : ''}`}>
        {themes.map((t) => (
          <figure key={t} className="rounded-lg border" style={t === 'dark' ? { background: '#0d1117', borderColor: '#3d444d', color: '#d1d7e0' } : { background: '#fff', borderColor: '#d1d9e0', color: '#1f2328' }}>
            <figcaption className="border-b px-4 py-2 font-mono text-xs" style={{ borderColor: 'inherit' }}>{example ? 'you' : user.login}/README.md, {t} mode</figcaption>
            <div className="p-3"><Live svg={draw(parts, { look, theme: t, score, still })} label={describe(shown, look)} width={SIZES[look].w} report={report} /></div>
          </figure>
        ))}
      </div>
      <div className="mt-5 flex flex-wrap gap-x-8 gap-y-3">
        <Choice label="Colors" value={theme} onChange={setTheme} options={[['auto', 'Match the reader'], ['light', 'Light'], ['dark', 'Dark']]} />
        <Choice label="Motion" value={still ? 'still' : 'gentle'} onChange={(v) => setStill(v === 'still')} options={[['gentle', 'Gentle'], ['still', 'Still']]} />
        {look === 'card' && <label className="flex min-h-10 items-center gap-2 text-sm font-semibold"><input type="checkbox" className="size-4 accent-(--accent)" checked={score} onChange={(e) => setScore(e.target.checked)} />Show the score</label>}
      </div>
      {example ? (
        <div className="mt-6 flex flex-wrap items-center gap-4"><button type="button" className="btn btn-main min-h-11 px-5 font-bold" onClick={onType}>Make mine</button><p className="text-sm text-soft">Type your username to get the code.</p></div>
      ) : (
        <>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <CopyButton className="btn btn-main min-h-11 px-5 font-bold" text={code} label="Copy the code" onCopied={onCopied} />
            <button type="button" className="btn min-h-11 px-4" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Hide the code' : 'See the code'}</button>
          </div>
          {open && <textarea readOnly aria-label="Code for your README" value={code} rows={8} onFocus={(e) => e.target.select()} className="field mt-3 w-full p-3 font-mono text-xs" />}
          <ol className="mt-6 grid gap-x-8 gap-y-4 text-sm leading-relaxed sm:grid-cols-3">
            <li className="border-t-2 border-accent pt-2"><strong className="block">1. Open your profile README</strong>{has
              ? <>You have one already: <a className="underline underline-offset-2" href={`https://github.com/${user.login}/${user.login}`} target="_blank" rel="noopener">open it</a> and press the pencil.</>
              : <><a className="underline underline-offset-2" href={`https://github.com/new?name=${user.login}&visibility=public`} target="_blank" rel="noopener">Create a repository</a> called {user.login}. Make it public and add a README.</>}</li>
            <li className="border-t-2 border-accent pt-2"><strong className="block">2. Paste the code</strong>Put it anywhere in the file. The preview tab shows how it looks.</li>
            <li className="border-t-2 border-accent pt-2"><strong className="block">3. Commit</strong>It is now on github.com/{user.login}, and it keeps itself up to date.</li>
          </ol>
        </>
      )}
    </div>
  )
}
