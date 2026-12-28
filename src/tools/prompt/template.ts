/** Text with blanks: {{topic}}, {{length=200 words}} with a default, {{tone:warm|formal}} with choices. */
export interface Blank { kind: 'blank'; name: string; from: number; to: number; initial: string; choices: string[] }
export type Piece = { kind: 'text'; text: string } | Blank
export type Values = Record<string, string>

const BLANK = /(\\?)\{\{\s*([\p{L}_][\p{L}\p{M}\d_ -]{0,39}?)\s*(?:([=:])((?:(?!\{\{|\}\}).)*))?\}\}/gu

/** Splits a template. A backslash before the braces keeps them as plain text. */
export function parseTemplate(text: string): Piece[] {
  const out: Piece[] = []
  let at = 0
  const plain = (s: string) => {
    const last = out.at(-1)
    if (!s) return
    if (last?.kind === 'text') last.text += s
    else out.push({ kind: 'text', text: s })
  }
  for (const m of text.matchAll(BLANK)) {
    plain(text.slice(at, m.index))
    at = m.index + m[0].length
    if (m[1]) {
      plain(m[0].slice(1))
      continue
    }
    const choices = m[3] === ':' ? [...new Set(m[4].split('|').map((c) => c.trim()).filter(Boolean))] : []
    out.push({ kind: 'blank', name: m[2], from: m.index, to: at, initial: m[3] === '=' ? m[4].trim() : (choices[0] ?? ''), choices })
  }
  plain(text.slice(at))
  return out
}

/** Each blank once. The first one that brings a default or choices decides for the rest. */
export function blanks(pieces: Piece[]): Blank[] {
  const seen = new Map<string, Blank>()
  for (const p of pieces) if (p.kind === 'blank' && (!seen.has(p.name) || (!seen.get(p.name)!.initial && p.initial))) seen.set(p.name, p)
  return [...seen.values()]
}

const own = (values: Values, name: string) => (Object.hasOwn(values, name) ? values[name] : undefined)

/** What a blank holds now: what was typed, or else its default. */
export const valueOf = (b: Blank, values: Values) => own(values, b.name) ?? b.initial

/** The finished prompt. Blanks without a value stay visible as {{name}}, so nothing goes missing unnoticed. */
export function fill(pieces: Piece[], values: Values): string {
  const by = new Map(blanks(pieces).map((b) => [b.name, b]))
  return pieces.map((p) => (p.kind === 'text' ? p.text : valueOf(by.get(p.name)!, values) || `{{${p.name}}}`)).join('')
}

export const words = (s: string) => s.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu)?.length ?? 0
