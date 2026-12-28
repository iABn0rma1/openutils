import type { EditorView } from '@codemirror/view'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Editor } from '../../components/Editor'
import { ToolPage } from '../../components/Layout'
import { CopyButton, markUsed, Note, ShareButton, Tabs } from '../../components/ui'
import { download } from '../../lib/download'
import { useTour } from '../../lib/hooks'
import { readShare } from '../../lib/share'
import { compare } from './diff'
import { categories, fileName, MAX_PROMPTS, merge, newId, readPrompts, saveVersion, starter, toJson, toMarkdown, type Prompt } from './library'
import { blanks, fill, parseTemplate, valueOf, words, type Blank, type Values } from './template'

const STORE = 'openutils:prompts'
const FIRST = 'teach'
const NOW = 'now'
type Tab = 'fill' | 'edit' | 'versions'

/** The demo fills in the same prompt three times, which is the whole idea of the page. */
const SCENES: Values[] = [
  { topic: 'how black holes form', background: 'school physics', world: 'cooking' },
  { topic: 'compound interest', background: 'percentages', world: 'sport' },
  { topic: 'why the sky is blue', background: 'the basics', world: 'everyday life' },
]

function Field({ blank, value, again, onChange }: { blank: Blank; value: string; again: boolean; onChange: (v: string) => void }) {
  const label = again ? `${blank.name}, repeated` : blank.name
  if (blank.choices.length)
    return (
      <select aria-label={label} className="blank" value={value} onChange={(e) => onChange(e.target.value)}>
        {blank.choices.map((c) => <option key={c}>{c}</option>)}
      </select>
    )
  return (
    <textarea
      aria-label={label} className="blank" rows={1} cols={Math.min(40, Math.max(6, (value || blank.name).length + 1))}
      placeholder={blank.name} value={value} spellCheck={false} data-empty={!value || undefined} onChange={(e) => onChange(e.target.value)}
    />
  )
}

export default function PromptStudio() {
  const [prompts, setPrompts] = useState(starter)
  const [current, setCurrent] = useState(FIRST)
  const [tab, setTab] = useState<Tab>('fill')
  const [typed, setTyped] = useState<Record<string, Values>>({})
  const [search, setSearch] = useState('')
  const [message, setMessage] = useState<{ tone: 'good' | 'bad'; text: string } | null>(null)
  const [deleted, setDeleted] = useState<{ prompt: Prompt; at: number } | null>(null)
  const view = useRef<EditorView>(null)

  // Saving. Only changes made here are written, so opening the page never touches what is stored.
  const unsaved = useRef<Prompt[] | null>(null)
  const flush = useCallback(() => {
    if (!unsaved.current) return
    try {
      localStorage.setItem(STORE, JSON.stringify({ prompts: unsaved.current }))
      unsaved.current = null
    } catch {
      setMessage({ tone: 'bad', text: 'This browser did not save your changes. Export your prompts before you close the page.' })
    }
  }, [])
  const latest = useRef(prompts)
  latest.current = prompts
  const change = (next: Prompt[]) => {
    latest.current = unsaved.current = next
    setPrompts(next)
  }
  useEffect(() => {
    const t = setTimeout(flush, 300)
    return () => clearTimeout(t)
  }, [prompts, flush])

  // Demo
  const typing = useRef<{ timer: ReturnType<typeof setInterval>; full: Values } | null>(null)
  const finish = useCallback(() => {
    if (!typing.current) return
    clearInterval(typing.current.timer)
    const { full } = typing.current
    setTyped((t) => ({ ...t, [FIRST]: full }))
    typing.current = null
  }, [])
  const tour = useTour(SCENES.length, 4400, (i) => {
    finish()
    const full = SCENES[i]
    let n = 0
    const timer = setInterval(() => {
      if (++n >= full.topic.length + full.background.length) return finish()
      const topic = full.topic.slice(0, n)
      setTyped((t) => ({ ...t, [FIRST]: { ...full, topic, background: full.background.slice(0, Math.max(0, n - full.topic.length)) } }))
    }, 50)
    typing.current = { timer, full }
  })

  useEffect(() => {
    const read = () => {
      try {
        const raw = localStorage.getItem(STORE)
        return raw ? readPrompts(JSON.parse(raw)) : null
      } catch {
        return null
      }
    }
    const kept = read()
    const shared = readShare(['name', 'category', 'text'] as const)
    const have = kept ?? latest.current
    if (kept) {
      setPrompts(kept)
      latest.current = kept
      setCurrent(kept[0]?.id ?? '')
    }
    if (shared?.text) {
      const [p] = readPrompts([{ ...shared, name: shared.name || 'Pasted prompt' }])
      const r = merge(have, [p])
      const open = r.added[0] ?? have.find((x) => x.name === p.name && x.text === p.text)
      if (r.added.length) change(r.prompts)
      if (open) setCurrent(open.id)
      else setMessage({ tone: 'bad', text: `Your library is full at ${MAX_PROMPTS} prompts, so this one was not added.` })
      // Reloading must not add it a second time.
      if (location.hash) history.replaceState(null, '', location.pathname)
    } else if (!kept) tour.start()

    const events = ['pointerdown', 'keydown', 'focusin'] as const
    events.forEach((e) => window.addEventListener(e, finish, true))
    // Another tab saved: show its version instead of overwriting it later.
    const other = (e: StorageEvent) => {
      if (e.key !== STORE || unsaved.current) return
      const next = read()
      if (next) setPrompts(next)
    }
    window.addEventListener('storage', other)
    window.addEventListener('pagehide', flush)
    return () => {
      events.forEach((e) => window.removeEventListener(e, finish, true))
      window.removeEventListener('storage', other)
      window.removeEventListener('pagehide', flush)
      clearInterval(typing.current?.timer)
      flush()
    }
  }, [])

  const prompt = prompts.find((p) => p.id === current) ?? prompts[0]
  const update = (fn: (p: Prompt) => Prompt) => change(latest.current.map((p) => (p.id === prompt.id ? fn(p) : p)))

  const pieces = useMemo(() => parseTemplate(prompt?.text ?? ''), [prompt?.text])
  const fields = useMemo(() => new Map(blanks(pieces).map((b) => [b.name, b])), [pieces])
  const values = useMemo(() => {
    // A choice that was edited away no longer counts.
    const mine = typed[prompt?.id] ?? {}
    return Object.fromEntries(Object.entries(mine).filter(([k, v]) => !fields.get(k)?.choices.length || fields.get(k)!.choices.includes(v)))
  }, [typed, prompt?.id, fields])
  const empty = [...fields.values()].filter((b) => !valueOf(b, values)).map((b) => b.name)
  const finished = fill(pieces, values)
  const marks = useMemo(() => pieces.flatMap((p) => (p.kind === 'blank' ? [{ from: p.from, to: p.to, className: 'cm-blank' }] : [])), [pieces])

  const shown = prompts.filter((p) => `${p.name} ${p.category} ${p.text}`.toLowerCase().includes(search.trim().toLowerCase()))
  const open = (id: string, to: Tab = 'fill') => (setCurrent(id), setTab(to), setMessage(null))
  const add = () => {
    if (prompts.length >= MAX_PROMPTS) return setMessage({ tone: 'bad', text: `Your library is full at ${MAX_PROMPTS} prompts. Delete one first.` })
    const p: Prompt = { id: newId(), name: 'New prompt', category: prompt?.category ?? '', text: 'Explain {{topic}} to {{reader=a curious beginner}}.', versions: [] }
    change([...latest.current, p])
    setSearch('')
    open(p.id, 'edit')
  }
  const remove = () => {
    const at = prompts.indexOf(prompt)
    const rest = prompts.filter((p) => p !== prompt)
    change(rest)
    setDeleted({ prompt, at })
    open((rest[at] ?? rest[at - 1])?.id ?? '')
  }
  const undo = () => {
    if (!deleted) return
    change(latest.current.toSpliced(deleted.at, 0, deleted.prompt))
    open(deleted.prompt.id)
    setDeleted(null)
  }
  const load = async (file: File | undefined) => {
    if (!file) return
    try {
      const found = readPrompts(JSON.parse(await file.text()))
      if (!found.length) return setMessage({ tone: 'bad', text: `${file.name} has no prompts in it. Choose a JSON file exported from this page.` })
      const r = merge(latest.current, found)
      if (r.added.length) (change(r.prompts), open(r.added[0].id), setDeleted(null))
      const skipped = found.length - r.added.length
      setMessage({ tone: 'good', text: `Added ${r.added.length} of ${found.length}.${skipped ? ` Skipped ${skipped} that you already have or that do not fit.` : ''}` })
    } catch {
      setMessage({ tone: 'bad', text: `${file.name} is not a JSON file this page can read.` })
    }
  }
  const save = (list: Prompt[], name: string, kind: 'json' | 'md') => {
    if (kind === 'json') download(`${name}.json`, toJson(list), 'application/json')
    else download(`${name}.md`, toMarkdown(list), 'text/markdown')
    markUsed()
  }
  const insertBlank = () => {
    const v = view.current
    if (!v) return
    const { from, to } = v.state.selection.main
    const name = v.state.sliceDoc(from, to).replace(/[^\p{L}\p{M}\d_ -]+/gu, ' ').replace(/^[^\p{L}_]+/u, '').trim().slice(0, 40).trim() || 'name'
    v.dispatch({ changes: { from, to, insert: `{{${name}}}` }, selection: { anchor: from + 2, head: from + 2 + name.length } })
    v.focus()
  }

  const seen = new Set<string>()
  const same = prompt?.versions.at(-1)?.text === prompt?.text

  return (
    <ToolPage id="prompt" headline="Write it once. Fill in the blanks." pitch="No account, no prompt limit to pay your way past, and no copy of your prompts on anyone's server." band="#2c4400" demo={tour.on} docs={<Docs />}>
      <div className="grid grid-cols-1 items-start gap-x-8 gap-y-8 lg:grid-cols-[1fr_18rem]">
        <div className="min-w-0">
          {prompt ? (
            <div className="deck">
              <section className="panel relative" aria-label="Prompt">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 pt-3 sm:px-6">
                  <input aria-label="Prompt name" className="min-h-10 min-w-0 flex-1 basis-52 rounded bg-transparent text-lg font-bold" value={prompt.name} maxLength={100} onChange={(e) => update((p) => ({ ...p, name: e.target.value }))} />
                  <label className="flex items-center gap-2 text-sm text-soft">
                    Category
                    <input list="prompt-categories" className="field w-32" value={prompt.category} maxLength={40} placeholder="Other" onChange={(e) => update((p) => ({ ...p, category: e.target.value }))} />
                  </label>
                  <datalist id="prompt-categories">{categories(prompts).map((c) => <option key={c} value={c} />)}</datalist>
                </div>
                <div className="px-2 sm:px-4">
                  <Tabs label="Prompt views" value={tab} onChange={setTab} tabs={[['fill', 'Fill in'], ['edit', 'Edit'], ['versions', `Versions (${prompt.versions.length})`]]} />
                </div>

                {tab === 'fill' && (
                  <div className={`fill-in px-4 py-6 sm:px-8 sm:py-8 ${prompt.text.length > 420 ? 'text-lg sm:text-xl' : 'text-xl sm:text-[1.7rem]'}`}>
                    {pieces.map((p, i) => {
                      if (p.kind === 'text') return <span key={i}>{p.text}</span>
                      const again = seen.has(p.name)
                      seen.add(p.name)
                      const b = fields.get(p.name)!
                      return <Field key={i} blank={b} again={again} value={valueOf(b, values)} onChange={(v) => setTyped((t) => ({ ...t, [prompt.id]: { ...values, [p.name]: v } }))} />
                    })}
                    {!prompt.text && <p className="text-soft">This prompt is empty. Write it on the Edit tab.</p>}
                  </div>
                )}
                {tab === 'edit' && (
                  <div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
                      <button type="button" className="btn" onClick={insertBlank}>Make a blank</button>
                      <p className="text-sm text-soft">Select a word first to turn it into one. <code className="font-mono text-ink">{'{{length=200 words}}'}</code> has a default, <code className="font-mono text-ink">{'{{tone:warm|formal}}'}</code> has choices.</p>
                    </div>
                    <Editor key={prompt.id} value={prompt.text} onChange={(text) => update((p) => ({ ...p, text }))} label="Prompt text" marks={marks} bare viewRef={view} className="prompt-text h-96 border-t border-line" />
                  </div>
                )}
                {tab === 'versions' && <Versions key={prompt.id} prompt={prompt} update={update} />}

                <div className="flex flex-wrap items-center gap-2 border-t border-line px-4 py-3 sm:px-6">
                  <CopyButton text={finished} label="Copy prompt" className="btn btn-main min-h-11 px-5 text-base" disabled={!prompt.text} />
                  <button type="button" className="btn min-h-11" disabled={same || !prompt.text} title={same ? 'Nothing changed since the last version' : undefined} onClick={() => update((p) => saveVersion(p, Date.now()))}>
                    {same ? 'Version saved' : 'Save version'}
                  </button>
                  <p className="text-sm text-soft sm:ml-2">
                    {empty.length > 0 && <span className="font-semibold text-warn">Still empty: {empty.slice(0, 4).join(', ')}{empty.length > 4 && ` and ${empty.length - 4} more`}. </span>}
                    {words(finished).toLocaleString('en')} words
                  </p>
                </div>
              </section>
            </div>
          ) : (
            <div className="panel p-8">
              <p className="text-xl font-bold">Your library is empty.</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" className="btn btn-main" onClick={add}>Write a prompt</button>
                <button type="button" className="btn" onClick={() => { const s = starter(); change(s); open(FIRST); setDeleted(null) }}>Bring back the examples</button>
              </div>
            </div>
          )}
          {prompt && (
            <div className="mt-7 flex flex-wrap gap-2">
              {Object.keys(typed[prompt.id] ?? {}).length > 0 && <button type="button" className="btn" onClick={() => setTyped((t) => ({ ...t, [prompt.id]: {} }))}>Reset blanks</button>}
              <ShareButton state={() => ({ name: prompt.name, category: prompt.category, text: prompt.text })} />
              <button type="button" className="btn" onClick={() => save([prompt], fileName(prompt.name), 'md')}>Save as Markdown</button>
              <button type="button" className="btn" onClick={() => save([prompt], fileName(prompt.name), 'json')}>Save as JSON</button>
              <button type="button" className="btn" onClick={remove}>Delete</button>
            </div>
          )}
          {(message || deleted) && (
            <div className="mt-4 space-y-2">
              {message && <Note tone={message.tone}>{message.text}</Note>}
              {deleted && <Note tone="info">Deleted {deleted.prompt.name}. <button type="button" className="font-semibold underline underline-offset-2" onClick={undo}>Undo</button></Note>}
            </div>
          )}
        </div>

        <section className="panel" aria-label="Your prompts">
          <div className="flex items-center gap-2 border-b border-line p-3">
            <input type="search" aria-label="Search prompts" placeholder="Search prompts" className="field min-w-0 flex-1" value={search} onChange={(e) => setSearch(e.target.value)} />
            <button type="button" className="btn btn-main" onClick={add}>New</button>
          </div>
          <div className="max-h-[32rem] overflow-y-auto py-2">
            {categories(shown).map((c) => (
              <div key={c} className="py-1.5">
                <h2 className="px-4 pb-1 text-sm text-soft">{c}</h2>
                <ul>
                  {shown.filter((p) => (p.category || 'Other') === c).map((p) => (
                    <li key={p.id}>
                      <button type="button" aria-current={p === prompt || undefined} onClick={() => open(p.id)} className="min-h-10 w-full px-4 py-1.5 text-left font-medium -outline-offset-2 hover:bg-sunk aria-[current]:bg-wash aria-[current]:font-bold">
                        {p.name || 'Untitled'}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            {!shown.length && <p className="px-4 py-3 text-sm text-soft">{prompts.length ? 'No prompt matches that.' : 'Nothing here yet.'}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-2 border-t border-line p-3">
            <button type="button" className="btn" disabled={!prompts.length} onClick={() => save(prompts, 'prompts', 'json')}>Export all</button>
            <button type="button" className="btn" disabled={!prompts.length} onClick={() => save(prompts, 'prompts', 'md')}>As Markdown</button>
            <label className="btn cursor-pointer focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-(--accent)">
              Import
              <input type="file" accept=".json,application/json" className="sr-only" onChange={(e) => { void load(e.target.files?.[0]); e.target.value = '' }} />
            </label>
          </div>
        </section>
      </div>
    </ToolPage>
  )
}

const when = (at: number) => (at ? new Date(at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : 'Date unknown')

function Versions({ prompt, update }: { prompt: Prompt; update: (fn: (p: Prompt) => Prompt) => void }) {
  const { versions, text } = prompt
  const saved = versions.at(-1)?.text === text
  const [a, setA] = useState((versions.at(saved ? -2 : -1) ?? versions.at(-1))?.id ?? NOW)
  const [b, setB] = useState(NOW)
  const textOf = (id: string) => versions.find((v) => v.id === id)?.text ?? text
  const [before, after] = [textOf(a), textOf(b)]
  const parts = useMemo(() => compare(before, after), [before, after])
  const show = { same: (t: string): ReactNode => t, added: (t: string) => <ins>{t}</ins>, removed: (t: string) => <del>{t}</del> }
  if (!versions.length)
    return <p className="max-w-xl px-4 py-8 text-lg leading-relaxed text-soft sm:px-8">No versions yet. Save one before you change a prompt that works, and you can compare the two or go back to it.</p>
  const pick = (label: string, value: string, set: (v: string) => void) => (
    <label className="flex items-center gap-2 text-sm">
      {label}
      <select className="field" value={versions.some((v) => v.id === value) ? value : NOW} onChange={(e) => set(e.target.value)}>
        {versions.map((v, i) => <option key={v.id} value={v.id}>Version {i + 1}</option>)}
        <option value={NOW}>Text now</option>
      </select>
    </label>
  )
  return (
    <div className="grid lg:grid-cols-[1fr_19rem]">
      <div className="min-w-0 px-4 py-4 sm:px-6">
        <div className="flex flex-wrap gap-x-5 gap-y-2">{pick('Compare', a, setA)}{pick('with', b, setB)}</div>
        <div className="compare mt-4 leading-relaxed" role="region" aria-label="Changes">
          {before === after ? <p className="text-soft">These two are the same.</p> : parts.map((p, i) => <span key={i}>{show[p.kind](p.text)}</span>)}
        </div>
      </div>
      <ol reversed className="max-h-[32rem] divide-y divide-line overflow-y-auto border-line max-lg:border-t lg:border-l">
        {versions.map((v, i) => ({ v, i })).reverse().map(({ v, i }) => (
          <li key={v.id} className="px-4 py-3">
            <div className="flex items-baseline justify-between gap-2"><h3 className="font-bold">Version {i + 1}</h3><span className="text-sm text-soft">{when(v.at)}</span></div>
            <input aria-label={`Note for version ${i + 1}`} className="field mt-2 w-full" placeholder="What changed, and did it help?" maxLength={200} value={v.note} onChange={(e) => update((p) => ({ ...p, versions: p.versions.map((x) => (x.id === v.id ? { ...x, note: e.target.value } : x)) }))} />
            {v.text !== text && <button type="button" className="btn mt-2" onClick={() => update((p) => ({ ...saveVersion(p, Date.now()), text: v.text }))}>Go back to this</button>}
          </li>
        ))}
      </ol>
    </div>
  )
}

function Docs() {
  return (
    <>
      <h2>How blanks work</h2>
      <ul>
        <li><code>{'{{topic}}'}</code> is a blank you fill in. Use the same name twice and both fill in together.</li>
        <li><code>{'{{length=200 words}}'}</code> starts with a value you can change.</li>
        <li><code>{'{{tone:warm|formal|blunt}}'}</code> gives you a list to choose from.</li>
        <li><code>{'\\{{name}}'}</code> stays as plain text, for prompts that are about templates.</li>
      </ul>
      <p>A blank you leave empty is copied as <code>{'{{topic}}'}</code>, so you notice it before the AI does.</p>
      <h2>Does this page run my prompts?</h2>
      <p>No. It sends nothing to any AI service and needs no key. Copy the finished prompt into the assistant you already use.</p>
      <h2>Where are my prompts kept?</h2>
      <p>
        In this browser, on this device. Clearing your browsing data deletes them, so export a copy now and then. What you type into the blanks is
        never saved, exported or put in a share link. Only the prompt itself is.
      </p>
      <h2>Comparing versions</h2>
      <p>
        Save a version when a prompt works. When you change it, the Versions tab marks every word that was added or removed. Write down whether the change
        helped, because in a month you will not remember. Each prompt keeps its last 50 versions.
      </p>
      <h2>Writing a prompt worth keeping</h2>
      <ul>
        <li>Say who will read the answer and what they will do with it.</li>
        <li>Say what to do when something is missing. "Ask me" and "say so" both work better than silence.</li>
        <li>Change one thing at a time, or you will not know which change helped.</li>
        <li>Put long material, such as code or notes, at the end under its own line.</li>
      </ul>
    </>
  )
}
