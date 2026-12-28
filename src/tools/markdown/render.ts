import hljs from 'highlight.js/lib/common'
import { Marked, type Token, type Tokens } from 'marked'

export interface Block {
  /** Unique within the document, and stable while other blocks change. */
  key: string
  /** First source line, counted from 1. */
  line: number
  /** Position of the source text in the document. */
  from: number
  raw: string
  html: string
  /** Source of a Mermaid diagram, drawn separately. */
  diagram?: string
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const ALERTS: Record<string, string> = { NOTE: 'Note', TIP: 'Tip', IMPORTANT: 'Important', WARNING: 'Warning', CAUTION: 'Caution' }

const colored = new Map<string, string>()
function highlight(code: string, lang: string): string {
  if (!hljs.getLanguage(lang)) return esc(code)
  const key = `${lang}\n${code}`
  let html = colored.get(key)
  if (html === undefined) {
    html = hljs.highlight(code, { language: lang }).value
    if (colored.size > 200) colored.clear()
    colored.set(key, html)
  }
  return html
}

/** The same address GitHub gives a heading. */
export const slug = (text: string) =>
  text.trim().toLowerCase().replace(/[^\p{L}\p{N}\p{M}\s_-]/gu, '').replace(/\s/g, '-')

const plain = (tokens: Token[] = []): string =>
  tokens.map((t) => ('tokens' in t && t.tokens ? plain(t.tokens) : t.type === 'image' ? '' : t.type === 'escape' || t.type === 'text' || t.type === 'codespan' ? (t as Tokens.Text).text : '')).join('')

/** Turns GitHub-flavoured Markdown into blocks. The HTML still needs sanitizing. */
export function render(source: string): Block[] {
  const slugs = new Map<string, number>()
  const notes = new Map<string, Token[]>()
  const cited: string[] = []

  const md: Marked = new Marked({
    gfm: true,
    extensions: [
      {
        name: 'noteDef',
        level: 'block',
        start: (s) => s.match(/^\[\^/m)?.index,
        tokenizer(s) {
          const m = /^\[\^([^\]\s]+)\]:[ \t]*([^\n]*(?:\n(?: {2,}|\t)[^\n]+)*)(?:\n+|$)/.exec(s)
          if (!m) return
          const tokens = this.lexer.inlineTokens(m[2].replace(/\n\s+/g, '\n'))
          if (!notes.has(m[1])) notes.set(m[1], tokens)
          return { type: 'noteDef', raw: m[0] }
        },
        renderer: () => '',
      },
      {
        name: 'noteRef',
        level: 'inline',
        start: (s) => s.indexOf('[^'),
        tokenizer(s) {
          const m = /^\[\^([^\]\s]+)\](?!:)/.exec(s)
          if (m) return { type: 'noteRef', raw: m[0], id: m[1] }
        },
        renderer(t) {
          if (!notes.has(t.id)) return esc(t.raw)
          let n = cited.indexOf(t.id) + 1
          const first = !n
          if (first) n = cited.push(t.id)
          return `<sup><a href="#fn-${n}"${first ? ` id="fnref-${n}"` : ''} aria-label="Footnote ${n}">${n}</a></sup>`
        },
      },
    ],
    renderer: {
      heading({ tokens, depth }) {
        const base = slug(plain(tokens))
        const n = slugs.get(base) ?? 0
        slugs.set(base, n + 1)
        return `<h${depth} id="${esc(n ? `${base}-${n}` : base)}">${this.parser.parseInline(tokens)}</h${depth}>\n`
      },
      code({ text, lang }) {
        const name = (lang ?? '').split(/\s/)[0].toLowerCase()
        return `<pre${name ? ` data-lang="${esc(name)}"` : ''}><code>${highlight(text, name)}</code></pre>\n`
      },
      checkbox: ({ checked }) => `<input type="checkbox"${checked ? ' checked=""' : ''} aria-label="Task done"> `,
      table(t) {
        const cell = (c: Tokens.TableCell, tag: string) => `<${tag}${c.align ? ` align="${c.align}"` : ''}>${this.parser.parseInline(c.tokens)}</${tag}>`
        return `<div class="table-box"><table><thead><tr>${t.header.map((c) => cell(c, 'th')).join('')}</tr></thead><tbody>${t.rows.map((r) => `<tr>${r.map((c) => cell(c, 'td')).join('')}</tr>`).join('')}</tbody></table></div>\n`
      },
      blockquote({ tokens }) {
        const first = tokens[0] as Tokens.Paragraph | undefined
        const m = first?.type === 'paragraph' && /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\][ \t]*(?:\n|$)/.exec(first.raw)
        if (!m) return `<blockquote>${this.parser.parse(tokens)}</blockquote>\n`
        const rest = md.lexer(first.raw.slice(m[0].length) || ' ')
        return `<div class="alert alert-${m[1].toLowerCase()}"><p class="alert-title">${ALERTS[m[1]]}</p>${this.parser.parse(rest)}${this.parser.parse(tokens.slice(1))}</div>\n`
      },
    },
  })

  const blocks: Block[] = []
  const seen = new Map<string, number>()
  let from = 0
  let line = 1
  for (const t of md.lexer(source)) {
    if (t.type !== 'space' && t.type !== 'def' && t.type !== 'noteDef') {
      const diagram = t.type === 'code' && (t as Tokens.Code).lang?.trim().toLowerCase() === 'mermaid' ? (t as Tokens.Code).text : undefined
      const n = seen.get(t.raw) ?? 0
      seen.set(t.raw, n + 1)
      blocks.push({ key: `${t.type}-${blocks.length}`, line, from, raw: t.raw, html: md.parser([t]), diagram })
    }
    from += t.raw.length
    line += t.raw.split('\n').length - 1
  }
  if (cited.length) {
    // A note can cite another note, which adds to the list while it is read.
    let items = ''
    for (let i = 0; i < cited.length; i++)
      items += `<li id="fn-${i + 1}">${md.Parser.parseInline(notes.get(cited[i])!, md.defaults)} <a href="#fnref-${i + 1}" aria-label="Back to text">↩</a></li>`
    blocks.push({ key: 'notes', line, from, raw: '', html: `<section class="notes"><ol>${items}</ol></section>` })
  }
  return blocks
}

const TASK = /^((?:[ \t]|>)*(?:[-*+]|\d{1,9}[.)])[ \t]+\[)([ xX])(?=\][ \t])/gm

/** Ticks or clears the nth task in a block. Null when the task cannot be placed with certainty. */
export function toggleTask(source: string, block: Pick<Block, 'from' | 'raw'>, index: number, total: number): string | null {
  const hits = [...block.raw.matchAll(TASK)]
  if (hits.length !== total || !hits[index]) return null
  const at = block.from + hits[index].index + hits[index][1].length
  return source.slice(0, at) + (hits[index][2] === ' ' ? 'x' : ' ') + source.slice(at + 1)
}

/** A name for the document: its first heading, or its first words. */
export function titleOf(source: string): string {
  const heading = /^#{1,6}[ \t]+(.+?)[ \t]*#*$/m.exec(source)?.[1]
  const text = (heading ?? source.trim().split('\n')[0]).replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_`~#>]/g, '').trim()
  return text.slice(0, 80) || 'Untitled'
}

export const fileName = (title: string) => slug(title).replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'document'

export function countWords(source: string): number {
  const text = source.replace(/^(```|~~~)[\s\S]*?^\1/gm, ' ').replace(/\]\([^)]*\)/g, ' ')
  return [...new Intl.Segmenter(undefined, { granularity: 'word' }).segment(text)].filter((s) => s.isWordLike).length
}
