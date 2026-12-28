import { markdown, markdownLanguage } from '@codemirror/lang-markdown'
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { EditorSelection } from '@codemirror/state'
import { keymap, type EditorView } from '@codemirror/view'
import { tags } from '@lezer/highlight'

/** Puts marks around the selection, or removes them when they are already there. */
export function wrap(v: EditorView, mark: string) {
  const n = mark.length
  v.dispatch(v.state.changeByRange((r) => {
    const { doc } = v.state
    if (doc.sliceString(r.from - n, r.from) === mark && doc.sliceString(r.to, r.to + n) === mark)
      return { changes: [{ from: r.from - n, to: r.from }, { from: r.to, to: r.to + n }], range: EditorSelection.range(r.from - n, r.to - n) }
    return { changes: [{ from: r.from, insert: mark }, { from: r.to, insert: mark }], range: EditorSelection.range(r.from + n, r.to + n) }
  }))
  v.focus()
  return true
}

/** Starts every selected line with a prefix, or removes it when all lines have it. */
export function prefix(v: EditorView, text: string) {
  const { doc, selection } = v.state
  const { from, to } = selection.main
  const lines = []
  for (let n = doc.lineAt(from).number; n <= doc.lineAt(to).number; n++) lines.push(doc.line(n))
  const all = lines.every((l) => l.text.startsWith(text))
  v.dispatch({ changes: lines.map((l) => (all ? { from: l.from, to: l.from + text.length } : { from: l.from, insert: text })) })
  v.focus()
}

export function link(v: EditorView) {
  const { from, to } = v.state.selection.main
  const text = v.state.sliceDoc(from, to) || 'link text'
  const at = from + text.length + 3
  v.dispatch({ changes: { from, to, insert: `[${text}](https://)` }, selection: { anchor: at, head: at + 8 } })
  v.focus()
  return true
}

/** Adds text as its own block after the current line. */
export function insertBlock(v: EditorView, text: string) {
  const line = v.state.doc.lineAt(v.state.selection.main.head)
  const lead = line.text.trim() ? '\n\n' : ''
  const at = line.to + lead.length + text.length
  v.dispatch({ changes: { from: line.to, insert: `${lead}${text}\n` }, selection: { anchor: at }, scrollIntoView: true })
  v.focus()
}

export const writing = [
  markdown({ base: markdownLanguage }),
  syntaxHighlighting(HighlightStyle.define([
    { tag: tags.heading1, fontWeight: '700', fontSize: '1.35em' },
    { tag: tags.heading2, fontWeight: '700', fontSize: '1.15em' },
    { tag: tags.heading, fontWeight: '700' },
    { tag: tags.strong, fontWeight: '700' },
    { tag: tags.emphasis, fontStyle: 'italic' },
    { tag: tags.strikethrough, textDecoration: 'line-through' },
    { tag: [tags.link, tags.url], color: 'var(--t-key)' },
    { tag: tags.monospace, color: 'var(--t-str)' },
    { tag: [tags.processingInstruction, tags.contentSeparator, tags.labelName], color: 'var(--soft)' },
  ])),
  keymap.of([
    { key: 'Mod-b', run: (v) => wrap(v, '**') },
    { key: 'Mod-i', run: (v) => wrap(v, '*'), preventDefault: true },
    { key: 'Mod-k', run: link, preventDefault: true },
  ]),
]
