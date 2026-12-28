import { defaultKeymap, history, historyKeymap } from '@codemirror/commands'
import { json } from '@codemirror/lang-json'
import { sql } from '@codemirror/lang-sql'
import { bracketMatching, foldGutter, HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { search, searchKeymap } from '@codemirror/search'
import { Annotation, Compartment, EditorState, type Extension, type Range } from '@codemirror/state'
import {
  Decoration, drawSelection, EditorView, highlightActiveLine, keymap, lineNumbers, placeholder as ph,
} from '@codemirror/view'
import { tags } from '@lezer/highlight'
import { useEffect, useRef, type RefObject } from 'react'

const colors = HighlightStyle.define([
  { tag: [tags.propertyName, tags.keyword], color: 'var(--t-key)' },
  { tag: tags.string, color: 'var(--t-str)' },
  { tag: tags.number, color: 'var(--t-num)' },
  { tag: [tags.bool, tags.null, tags.typeName], color: 'var(--t-atom)' },
  { tag: tags.comment, color: 'var(--soft)', fontStyle: 'italic' },
])

export interface Mark {
  from: number
  to: number
  className: string
}

interface Props {
  value: string
  onChange?: (value: string) => void
  /** Accessible name. */
  label: string
  language?: 'json' | 'sql' | 'text'
  marks?: Mark[]
  placeholder?: string
  className?: string
  onSubmit?: () => void
  /** Extra editor features. Must not change between renders. */
  extensions?: Extension
  /** Hides line numbers, for prose. */
  bare?: boolean
  /** Gives the page access to the editor, to insert text or follow scrolling. */
  viewRef?: RefObject<EditorView | null>
}

/** Marks text that came from the page rather than from typing. */
const fromPage = Annotation.define<boolean>()

/** Above this size, syntax colours and folding cost more than they help. */
const PLAIN_ABOVE = 2_000_000

export function Editor({
  value, onChange, label, language = 'text', marks, placeholder, className = 'h-96', onSubmit, extensions, bare, viewRef,
}: Props) {
  const host = useRef<HTMLDivElement>(null)
  const view = useRef<EditorView>(null)
  const cb = useRef({ onChange, onSubmit })
  cb.current = { onChange, onSubmit }
  const markSlot = useRef(new Compartment())
  const plain = value.length > PLAIN_ABOVE
  const readOnly = !onChange

  useEffect(() => {
    const lang: Extension =
      plain || language === 'text' ? [] : [language === 'json' ? json() : sql(), foldGutter()]
    const v = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: value,
        extensions: [
          extensions ?? [],
          // Tab is left alone on purpose, so keyboard users can move past the editor.
          keymap.of([
            { key: 'Mod-Enter', run: () => (cb.current.onSubmit?.(), !!cb.current.onSubmit) },
            ...defaultKeymap, ...historyKeymap, ...searchKeymap,
          ]),
          bare ? [] : lineNumbers(), history(), drawSelection(), search({ top: true }), bracketMatching(),
          highlightActiveLine(), syntaxHighlighting(colors), lang,
          EditorView.lineWrapping,
          EditorView.contentAttributes.of({ 'aria-label': label, spellcheck: 'false' }),
          EditorState.readOnly.of(readOnly),
          placeholder ? ph(placeholder) : [],
          markSlot.current.of([]),
          EditorView.updateListener.of((u) => {
            if (u.docChanged && !u.transactions.some((t) => t.annotation(fromPage))) cb.current.onChange?.(u.state.doc.toString())
          }),
        ],
      }),
    })
    view.current = v
    if (viewRef) viewRef.current = v
    return () => {
      v.destroy()
      if (viewRef) viewRef.current = null
    }
    // The editor owns its text after creation; later changes are synced below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language, label, plain, readOnly, placeholder])

  useEffect(() => {
    const v = view.current
    if (v && v.state.doc.toString() !== value)
      v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: value }, annotations: fromPage.of(true) })
  }, [value, language, label, plain, readOnly, placeholder])

  useEffect(() => {
    const v = view.current
    if (!v) return
    const size = v.state.doc.length
    const ranges: Range<Decoration>[] = (marks ?? [])
      .filter((m) => m.from < m.to && m.to <= size)
      .map((m) => Decoration.mark({ class: m.className }).range(m.from, m.to))
    v.dispatch({
      effects: markSlot.current.reconfigure(EditorView.decorations.of(Decoration.set(ranges, true))),
    })
  }, [marks, value, language, label, plain, readOnly, placeholder])

  return <div ref={host} className={`cm-host overflow-hidden ${className}`} />
}
