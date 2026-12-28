import '@fontsource-variable/newsreader/wght.css'
import '@fontsource-variable/newsreader/wght-italic.css'
import type { EditorView } from '@codemirror/view'
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { Editor } from '../../components/Editor'
import { Shell } from '../../components/Layout'
import { CopyButton, ShareButton } from '../../components/ui'
import { download } from '../../lib/download'
import { readShare } from '../../lib/share'
import { relative } from '../../lib/time'
import { site } from '../../site'
import { insertBlock, link, prefix, wrap, writing } from './commands'
import { Diagram } from './Diagram'
import { stagePrint, standalone } from './output'
import './paper.css'
import { countWords, fileName, render, titleOf, toggleTask } from './render'
import { sanitize } from './sanitize'
import { deleteDoc, listDocs, saveDoc, type Doc } from './store'
import './studio.css'
import { isStyle, STYLES, type StyleId } from './styles'
import { TableDialog } from './TableDialog'
import { DIAGRAMS, WELCOME } from './welcome'

type View = 'split' | 'write' | 'read'
const LAST = 'openutils:md-last'
const SEEN = 'openutils:md-seen'
const STYLE = 'openutils:md-style'
const newId = () => crypto.randomUUID()

const memory = {
  get(k: string) {
    try {
      return localStorage.getItem(k)
    } catch {
      return null
    }
  },
  set(k: string, v: string | null) {
    try {
      if (v === null) localStorage.removeItem(k)
      else localStorage.setItem(k, v)
    } catch {
      /* Storage is blocked: the choice lasts for this visit. */
    }
  },
}

export default function MarkdownStudio() {
  const [text, setText] = useState(WELCOME)
  const [id, setId] = useState('welcome')
  const [style, setStyle] = useState<StyleId>('press')
  const [view, setView] = useState<View>('split')
  const [full, setFull] = useState(false)
  const [intro, setIntro] = useState(false)
  const [saved, setSaved] = useState<'' | 'saving' | 'saved' | 'failed'>('')
  const [docs, setDocs] = useState<Doc[]>([])
  const [table, setTable] = useState(false)
  const [thanks, setThanks] = useState<'no' | 'show' | 'closed'>('no')
  const [message, setMessage] = useState('')
  const editor = useRef<EditorView>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const paper = useRef<HTMLElement>(null)
  const library = useRef<HTMLDialogElement>(null)
  const unsaved = useRef<Doc | null>(null)

  // Opening: a shared page, the last document, or the welcome page.
  useEffect(() => {
    const root = document.documentElement
    const first = root.classList.contains('md-intro')
    const show = () => root.classList.remove('md-intro', 'md-wait')
    const s = readShare(['text', 'style'] as const)
    const kept = s?.style ?? memory.get(STYLE)
    if (isStyle(kept)) setStyle(kept)
    listDocs().then(
      (all) => {
        setDocs(all)
        const last = all.find((d) => d.id === memory.get(LAST))
        if (!s?.text && last) {
          setText(last.text)
          setId(last.id)
          setSaved('saved')
        }
      },
      () => {},
    ).finally(show)
    if (s?.text) {
      setText(s.text)
      setId(newId())
    } else if (first) {
      setText('')
      setIntro(true)
    }
    return show
  }, [])

  // The welcome page types itself, slowly at first and then faster.
  useEffect(() => {
    if (!intro) return
    let frame = 0
    let at = 0
    const start = performance.now()
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 6500)
      const next = Math.floor(WELCOME.length * (0.12 * t + 0.88 * t ** 2.4))
      if (next !== at) {
        at = next
        setText(WELCOME.slice(0, at))
      }
      if (t < 1) frame = requestAnimationFrame(tick)
      else setIntro(false)
    }
    frame = requestAnimationFrame(tick)
    const skip = () => setIntro(false)
    window.addEventListener('keydown', skip)
    window.addEventListener('pointerdown', skip)
    window.addEventListener('wheel', skip, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('keydown', skip)
      window.removeEventListener('pointerdown', skip)
      window.removeEventListener('wheel', skip)
      setText(WELCOME)
      memory.set(SEEN, '1')
      requestAnimationFrame(() => {
        scroller.current?.scrollTo({ top: 0, behavior: 'smooth' })
        editor.current?.scrollDOM.scrollTo(0, 0)
      })
    }
  }, [intro])
  useEffect(() => {
    if (!intro) return
    // Keep the line being written in view on both sides.
    for (const el of [scroller.current, editor.current?.scrollDOM]) {
      if (!el) continue
      const inner = el === scroller.current ? paper.current!.lastElementChild?.lastElementChild : el.querySelector('.cm-line:last-child')
      const over = (inner?.getBoundingClientRect().bottom ?? 0) - el.getBoundingClientRect().bottom + 90
      if (over > 0) el.scrollTop += over
    }
  })

  const flush = useCallback(async () => {
    const d = unsaved.current
    if (!d) return
    unsaved.current = null
    try {
      await saveDoc(d)
      memory.set(LAST, d.id)
      setDocs((all) => [d, ...all.filter((x) => x.id !== d.id)])
      if (!unsaved.current) setSaved('saved')
    } catch {
      setSaved('failed')
    }
  }, [])
  const edit = (next: string) => {
    // The welcome page becomes a document of its own once someone changes it.
    const mine = id === 'welcome' ? newId() : id
    if (mine !== id) setId(mine)
    setText(next)
    setSaved('saving')
    unsaved.current = { id: mine, text: next, title: titleOf(next), updated: Date.now() }
  }
  useEffect(() => {
    if (!unsaved.current) return
    const t = setTimeout(flush, 500)
    return () => clearTimeout(t)
  }, [text, flush])
  useEffect(() => {
    const on = () => document.visibilityState === 'hidden' && flush()
    document.addEventListener('visibilitychange', on)
    return () => {
      document.removeEventListener('visibilitychange', on)
      flush()
    }
  }, [flush])

  const open = async (d: { id: string; text: string } | null) => {
    await flush()
    setId(d?.id ?? newId())
    setText(d?.text ?? '')
    setSaved(d ? 'saved' : '')
    memory.set(LAST, d?.id ?? null)
    library.current?.close()
    scroller.current?.scrollTo(0, 0)
    editor.current?.scrollDOM.scrollTo(0, 0)
    if (!d) {
      setView((v) => (v === 'read' || matchMedia('(max-width: 1023px)').matches ? 'write' : v))
      setTimeout(() => editor.current?.focus())
    }
  }
  const remove = async (d: Doc) => {
    if (!confirm(`Delete "${d.title}"? This cannot be undone.`)) return
    if (unsaved.current?.id === d.id) unsaved.current = null
    try {
      await deleteDoc(d.id)
    } catch {
      return setMessage('That document could not be deleted.')
    }
    const rest = docs.filter((x) => x.id !== d.id)
    setDocs(rest)
    if (d.id === id) open(rest[0] ?? null)
  }
  const openFile = async (f?: File) => {
    if (!f) return
    if (f.size > 5_000_000) return setMessage('That file is over 5 MB, which is too large to edit here.')
    const content = (await f.text()).replace(/\r\n?/g, '\n')
    await open({ id: newId(), text: content })
    setSaved('')
  }

  const settled = useDeferredValue(text)
  const blocks = useMemo(() => render(settled), [settled])
  const words = useMemo(() => countWords(settled), [settled])
  const title = titleOf(text)

  // The page follows the text as it scrolls.
  useEffect(() => {
    const dom = editor.current?.scrollDOM
    if (!dom || intro) return
    let frame = 0
    const follow = () => {
      const v = editor.current
      const box = scroller.current
      if (!v || !box || !paper.current || !dom.matches(':hover, :focus-within')) return
      if (dom.scrollTop < 4) return void (box.scrollTop = 0)
      const top = v.lineBlockAtHeight(dom.scrollTop)
      const line = v.state.doc.lineAt(top.from).number + (dom.scrollTop - top.top) / Math.max(1, top.height)
      const all = [...paper.current.querySelectorAll<HTMLElement>(':scope > .block')].filter((b) => b.firstElementChild)
      let k = all.findLastIndex((b) => Number(b.dataset.line) <= line)
      if (k < 0) k = 0
      if (!all[k]) return
      const y = (i: number) => all[i].firstElementChild!.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop
      const from = Number(all[k].dataset.line)
      const next = all[k + 1]
      const share = next ? (line - from) / Math.max(1, Number(next.dataset.line) - from) : 0
      box.scrollTop = y(k) + (next ? (y(k + 1) - y(k)) * Math.min(1, Math.max(0, share)) : 0) - 48
    }
    const on = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(follow)
    }
    dom.addEventListener('scroll', on, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      dom.removeEventListener('scroll', on)
    }
  }, [intro])

  useEffect(() => {
    if (!full) return
    const on = (e: KeyboardEvent) => e.key === 'Escape' && !document.querySelector('dialog[open]') && setFull(false)
    window.addEventListener('keydown', on)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', on)
      document.body.style.overflow = ''
    }
  }, [full])

  // Also covers printing from the browser's own menu.
  const titleRef = useRef(title)
  titleRef.current = title
  useEffect(() => {
    let undo: (() => void) | undefined
    const before = () => {
      undo?.()
      if (paper.current) undo = stagePrint(paper.current, titleRef.current)
    }
    const after = () => {
      undo?.()
      undo = undefined
    }
    window.addEventListener('beforeprint', before)
    window.addEventListener('afterprint', after)
    return () => {
      after()
      window.removeEventListener('beforeprint', before)
      window.removeEventListener('afterprint', after)
    }
  }, [])

  const done = () => setThanks((t) => (t === 'closed' ? t : 'show'))
  const exportHtml = async () => {
    download(`${fileName(title)}.html`, await standalone(paper.current!, title, style), 'text/html')
    done()
  }
  const choose = (s: StyleId) => {
    setStyle(s)
    memory.set(STYLE, s)
  }

  const onPaperClick = (e: MouseEvent) => {
    const target = e.target as HTMLElement
    const a = target.closest('a')
    if (a) {
      const href = a.getAttribute('href') ?? ''
      if (href.startsWith('#')) {
        e.preventDefault()
        let to = href.slice(1)
        try {
          to = decodeURIComponent(to)
        } catch {
          /* Not encoded: use it as written. */
        }
        paper.current?.querySelector(`[id="${CSS.escape(to)}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      }
      return
    }
    if (target instanceof HTMLInputElement && target.type === 'checkbox') {
      e.preventDefault()
      const host = target.closest<HTMLElement>('.block')
      const block = blocks[Number(host?.dataset.index)]
      if (!host || !block || settled !== text) return
      const boxes = [...host.querySelectorAll('input')]
      const next = toggleTask(text, block, boxes.indexOf(target), boxes.length)
      if (next !== null) edit(next)
    }
  }

  const act = (fn: (v: EditorView) => unknown) => () => editor.current && fn(editor.current)
  const tools: [string, string, () => unknown][] = [
    ['B', 'Bold', act((v) => wrap(v, '**'))], ['I', 'Italic', act((v) => wrap(v, '*'))], ['H', 'Heading', act((v) => prefix(v, '## '))],
    ['Link', 'Link', act(link)], ['List', 'List', act((v) => prefix(v, '- '))], ['Task', 'Task', act((v) => prefix(v, '- [ ] '))],
    ['Quote', 'Quote', act((v) => prefix(v, '> '))], ['Code', 'Code block', act((v) => insertBlock(v, '```js\n\n```'))], ['Table', 'Table', () => setTable(true)],
  ]
  const isWelcome = id === 'welcome'

  return (
    <Shell current="markdown">
      <section aria-label="Markdown Studio" className={`desk desk-${style} ${full ? 'desk-full' : ''} relative flex h-[calc(100dvh-9.5rem)] min-h-[34rem] flex-col xl:h-[calc(100dvh-6.5rem)]`}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          if (!e.dataTransfer.files.length) return
          e.preventDefault()
          openFile(e.dataTransfer.files[0])
        }}
      >
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-4 pt-3 pb-2 sm:px-6">
          <div className="contents min-w-0 items-center gap-3 md:flex">
            <h1 className="text-lg font-extrabold tracking-tight whitespace-nowrap">Markdown Studio</h1>
            <button type="button" className="btn" onClick={() => library.current?.showModal()}>Documents{docs.length > 0 && ` (${docs.length})`}</button>
            <button type="button" className={isWelcome && !intro ? 'btn btn-main' : 'btn'} onClick={() => open(null)}>{isWelcome ? 'Start writing' : 'New'}</button>
          </div>
          <div role="group" aria-label="Page style" className="flex items-center gap-1.5">
            {STYLES.map((s) => (
              <button key={s.id} type="button" title={s.note} aria-pressed={s.id === style} onClick={() => choose(s.id)}
                className="flex min-h-9 items-center gap-2 rounded-md px-2 text-sm font-medium text-soft hover:text-ink aria-pressed:bg-sunk aria-pressed:text-ink">
                <span aria-hidden="true" className="size-4 rounded-full ring-1 ring-ink/50" style={{ background: s.swatch }} />
                <span className="sr-only sm:not-sr-only">{s.name}</span>
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2 md:ml-auto">
            <button type="button" className="btn" title="Opens your browser's print window. Choose Save as PDF." disabled={!text.trim()} onClick={() => (window.print(), done())}>PDF</button>
            <button type="button" className="btn" disabled={!text.trim()} onClick={exportHtml}>HTML</button>
            <button type="button" className="btn" disabled={!text.trim()} onClick={() => (download(`${fileName(title)}.md`, text, 'text/markdown'), done())}>.md</button>
            <ShareButton state={() => ({ text, style })} />
            <button type="button" className="btn hidden lg:inline-flex" onClick={() => setFull(!full)}>{full ? 'Exit full screen' : 'Full screen'}</button>
          </div>
        </div>

        <div className="flex min-h-0 flex-1">
          <div className={`min-w-0 flex-1 flex-col ${view === 'write' ? 'flex' : view === 'read' ? 'hidden' : 'hidden lg:flex'}`}>
            <div role="toolbar" aria-label="Formatting" className="flex gap-1 overflow-x-auto px-3 py-1 sm:px-5">
              {tools.map(([t, name, run]) => (
                <button key={name} type="button" aria-label={name} title={name} onClick={run}
                  className={`min-h-9 min-w-9 rounded-md px-2 text-sm text-soft -outline-offset-2 hover:bg-sunk hover:text-ink ${t === 'B' ? 'font-extrabold' : t === 'I' ? 'italic' : 'font-medium'}`}>{t}</button>
              ))}
              <select aria-label="Insert a diagram" value="" className="min-h-9 w-24 rounded-md bg-transparent px-1 text-sm font-medium text-soft hover:text-ink [&>option]:bg-panel [&>option]:text-ink"
                onChange={(e) => insertBlock(editor.current!, `\`\`\`mermaid\n${DIAGRAMS[Number(e.target.value)][1]}\n\`\`\``)}>
                <option value="" disabled>Diagram</option>
                {DIAGRAMS.map(([n], i) => <option key={n} value={i}>{n}</option>)}
              </select>
            </div>
            <Editor bare value={text} onChange={edit} label="Markdown text" extensions={writing} viewRef={editor} className="min-h-0 flex-1" placeholder="# Start with a title" />
          </div>
          <div ref={scroller} tabIndex={0} role="region" aria-label="Finished page" className={`stage min-w-0 flex-1 overflow-auto px-3 pt-2 sm:px-8 ${view === 'write' ? 'hidden' : ''}`}>
            <article ref={paper} onClick={onPaperClick} className={`paper paper-${style} sheet ${intro ? 'sheet-lean sheet-set' : ''}`}>
              {blocks.map((b, i) =>
                b.diagram !== undefined
                  ? <div key={b.key} className="block" data-line={b.line} data-index={i}><Diagram code={b.diagram} style={style} quiet={intro && i === blocks.length - 1} /></div>
                  : <div key={b.key} className="block" data-line={b.line} data-index={i} dangerouslySetInnerHTML={{ __html: sanitize(b.html) }} />,
              )}
              {!blocks.length && !intro && <p style={{ color: 'var(--p-soft)' }}>Your page appears here as you write.</p>}
            </article>
          </div>
        </div>

        <div className="flex min-h-11 items-center justify-between gap-4 px-4 text-sm text-soft sm:px-6">
          <p role="status" className="truncate">
            {message || (saved === 'saving' ? 'Saving…' : saved === 'saved' ? 'Saved in this browser' : saved === 'failed' ? 'Not saved. This browser is blocking storage, so download a copy.' : isWelcome ? 'Nothing you write leaves this browser' : 'Saves as you write')}
          </p>
          <div className="flex shrink-0 items-center gap-4">
            <span className="hidden tabular-nums sm:inline">{words === 1 ? '1 word' : `${words.toLocaleString('en')} words`}, {Math.max(1, Math.round(words / 230))} min read</span>
            <div role="group" aria-label="View" className="flex">
              {([['write', 'Write'], ['split', 'Both'], ['read', 'Read']] as const).map(([v, n]) => (
                <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}
                  className={`min-h-9 rounded-md px-2.5 font-medium hover:text-ink aria-pressed:bg-sunk aria-pressed:text-ink ${v === 'split' ? 'hidden lg:block' : v === 'read' && view === 'split' ? 'max-lg:bg-sunk max-lg:text-ink' : ''}`}>{n}</button>
              ))}
            </div>
          </div>
        </div>

        {thanks === 'show' && (
          <aside className="absolute right-4 bottom-14 left-4 z-10 rounded-lg border border-line bg-panel p-5 shadow-2xl sm:left-auto sm:w-96">
            <h2 className="text-lg font-bold">Your page is ready to go</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-soft">
              Markdown Studio is free, with no watermark and nothing held back. {site.supportUrl ? 'If it saved you some time, you can help pay for the next tool.' : 'If it saved you some time, a star on GitHub helps other people find it.'}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {site.supportUrl && <a className="btn btn-main" href={site.supportUrl} target="_blank" rel="noopener">Buy me a coffee</a>}
              <a className={site.supportUrl ? 'btn' : 'btn btn-main'} href={site.repo} target="_blank" rel="noopener">Star on GitHub</a>
              <button type="button" className="btn" onClick={() => setThanks('closed')}>Close</button>
            </div>
          </aside>
        )}

        <dialog ref={library} aria-labelledby="library-title" className="m-auto max-h-[80dvh] w-[min(36rem,94vw)] overflow-auto rounded-lg border border-line bg-panel p-5 text-ink backdrop:bg-black/60">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="library-title" className="text-xl font-bold">Your documents</h2>
            <div className="flex gap-2">
              <label className="btn focus-within:outline-2 focus-within:outline-accent">Open a file<input type="file" accept=".md,.markdown,.txt,text/markdown,text/plain" className="sr-only" onChange={(e) => (openFile(e.target.files?.[0]), (e.target.value = ''))} /></label>
              <button type="button" className="btn" onClick={() => library.current?.close()}>Close</button>
            </div>
          </div>
          <ul className="mt-4 divide-y divide-line border-y border-line">
            {docs.map((d) => (
              <li key={d.id} className="flex items-center gap-2 py-1">
                <button type="button" className="min-w-0 flex-1 rounded px-2 py-2 text-left hover:bg-sunk" onClick={() => open(d)}>
                  <span className="block truncate font-semibold">{d.title}</span>
                  <span className="text-sm text-soft">{d.id === id ? 'Open now' : `Edited ${relative(d.updated, Date.now())}`}</span>
                </button>
                <button type="button" className="btn" aria-label={`Delete ${d.title}`} onClick={() => remove(d)}>Delete</button>
              </li>
            ))}
            {!docs.length && <li className="py-6 text-soft">Nothing saved yet. Documents appear here as soon as you write something.</li>}
          </ul>
          <p className="mt-3 text-sm text-soft">Documents live in this browser only. Clearing site data removes them, so download a copy of anything important.</p>
        </dialog>
        <TableDialog open={table} onClose={() => setTable(false)} onInsert={(md) => (setTable(false), setTimeout(() => editor.current && insertBlock(editor.current, md)))} />
      </section>

      <Below onChoose={(s) => (choose(s), window.scrollTo({ top: 0, behavior: 'smooth' }))} text={text} />
    </Shell>
  )
}

function Below({ onChoose, text }: { onChoose: (s: StyleId) => void; text: string }) {
  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6">
      <section className="pt-14">
        <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Same words, four ways to dress them</h2>
        <p className="mt-3 max-w-xl text-lg leading-relaxed text-soft">Change the style at any time. Exported pages and PDFs keep the one you chose.</p>
        <ul className="mt-8 grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
          {STYLES.map((s) => (
            <li key={s.id} className="group relative">
              <div className="mini shadow-lg" aria-hidden="true">
                <div className={`paper paper-${s.id}`}>
                  <div className="block" dangerouslySetInnerHTML={{ __html: '<h1>Field notes</h1>' }} />
                  <div className="block" dangerouslySetInnerHTML={{ __html: '<p>We reached the ridge at <strong>06:40</strong>, just before the light.</p><h2>What we carried</h2><ul><li>Two maps, <em>one of them wrong</em></li><li>A flask of coffee</li></ul><div class="table-box"><table><thead><tr><th>Marker</th><th>Height</th></tr></thead><tbody><tr><td>Lower gate</td><td>412 m</td></tr><tr><td>The ridge</td><td>1,086 m</td></tr></tbody></table></div>' }} />
                </div>
              </div>
              <button type="button" className="mt-3 block text-left font-bold after:absolute after:inset-0 group-hover:text-accent" onClick={() => onChoose(s.id)}>Use {s.name}</button>
              <p className="text-sm text-soft">{s.note}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-20 grid items-center gap-x-16 gap-y-6 rounded-xl bg-[#0a1a37] px-6 py-10 text-[#eef4fc] sm:px-12 md:grid-cols-[1fr_auto]">
        <div className="max-w-xl">
          <h2 className="text-3xl font-extrabold tracking-tight">Free, without the catch</h2>
          <p className="mt-3 text-lg leading-relaxed text-[#b9cae2]">
            No account, no watermark, no paid tier waiting behind an export button. One developer builds these tools in the open. {site.supportUrl ? 'Support from people who use them pays for the next one.' : 'If you like this one, telling someone about it is the best help there is.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          {site.supportUrl && <a className="btn btn-main min-h-12 px-5 text-base" href={site.supportUrl}>Buy me a coffee</a>}
          <a className="btn min-h-12 border-transparent bg-white px-5 text-base text-[#0a1a37]" href={site.repo}>Star on GitHub</a>
        </div>
      </section>

      <div className="prose-tool mt-20 max-w-2xl">
        <h2>What it supports</h2>
        <p>GitHub-flavoured Markdown: tables, task lists, footnotes, strikethrough, automatic links, coloured code and alerts such as <code>[!NOTE]</code>. Math is not supported yet.</p>
        <h2>Making a PDF</h2>
        <p>PDF opens your browser's print window. Choose <strong>Save as PDF</strong> as the printer. Text stays selectable and links stay clickable. If a dark style prints without its background, turn on <strong>Background graphics</strong>.</p>
        <h2>Exporting HTML</h2>
        <p>You get one file with its styles, fonts and diagrams inside. It opens anywhere, needs no internet connection and contains no scripts. Images you linked to are still loaded from their own addresses.</p>
        <h2>Diagrams</h2>
        <p>Start a code block with <code>```mermaid</code>, or choose one from the Diagram menu. Flowcharts, sequence diagrams, timelines, data models, state diagrams and charts all work, and they take on the colours of your page.</p>
        <h2>Where your writing goes</h2>
        <p>Nowhere. Documents are saved in this browser, and there is no server to receive them. A share link holds the whole document after the <code>#</code>, which browsers do not send to servers. If your document links to images on other sites, your browser loads them from there, as any web page would.</p>
        <p className="pt-4"><CopyButton text={text} label="Copy Markdown" /></p>
      </div>
    </div>
  )
}
