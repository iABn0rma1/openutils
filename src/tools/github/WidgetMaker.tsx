import { useMemo, useState } from 'react'
import { CopyButton } from '../../components/ui'
import type { Profile } from './github'
import type { Report } from './report'
import { describe, draw, embed, pack, SIZES, unpack, type Look, type Theme } from './widget'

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

/** Builds the picture for a GitHub profile README and the code that shows it. */
export function Widget({ profile, report, example, onType, onCopied }: { profile: Profile; report: Report; example: boolean; onType: () => void; onCopied: () => void }) {
  const { user } = profile
  const [look, setLook] = useState<Look>('card')
  const [theme, setTheme] = useState<Theme | 'auto'>('auto')
  const [score, setScore] = useState(false)
  const [open, setOpen] = useState(false)
  const packed = useMemo(() => pack(report, profile.fetchedAt), [report, profile])
  const shown = useMemo(() => unpack(user.login, user.name || user.login, packed)!, [user, packed])
  const code = embed(user, packed, { look, theme, score })
  // It has a README of its own name when the profile already shows one.
  const has = profile.repos.some((r) => r.name.toLowerCase() === user.login.toLowerCase())
  const themes: Theme[] = theme === 'auto' ? ['light', 'dark'] : [theme]
  return (
    <div>
      <div className={`grid gap-3 ${look === 'rings' && themes.length > 1 ? 'grid-cols-2' : ''}`}>
        {themes.map((t) => (
          <figure key={t} className="overflow-hidden rounded-lg border" style={t === 'dark' ? { background: '#0d1117', borderColor: '#3d444d', color: '#d1d7e0' } : { background: '#fff', borderColor: '#d1d9e0', color: '#1f2328' }}>
            <figcaption className="border-b px-4 py-2 font-mono text-xs" style={{ borderColor: 'inherit' }}>{example ? 'you' : user.login}/README.md, {t} mode</figcaption>
            <img className="mx-auto block h-auto max-w-full p-3 sm:p-5" alt={describe(shown)} width={SIZES[look].w + 40} height={SIZES[look].h + 40} src={`data:image/svg+xml,${encodeURIComponent(draw(shown, { look, theme: t, score }))}`} />
          </figure>
        ))}
      </div>
      <div className="mt-5 flex flex-wrap gap-x-8 gap-y-3">
        <Choice label="Shape" value={look} onChange={setLook} options={[['card', 'Card'], ['rings', 'Rings only']]} />
        <Choice label="Colors" value={theme} onChange={setTheme} options={[['auto', 'Match the reader'], ['light', 'Light'], ['dark', 'Dark']]} />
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
