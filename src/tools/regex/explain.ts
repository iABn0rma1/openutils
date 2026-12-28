import { RegExpParser, type AST } from '@eslint-community/regexpp'

export interface Line {
  raw: string
  text: string
  depth: number
}

const NAMED: Record<string, string> = {
  ' ': 'a space', '\t': 'a tab', '\n': 'a line break', '\r': 'a carriage return', '-': 'a hyphen', '.': 'a dot', ',': 'a comma',
  '/': 'a slash', '\\': 'a backslash', '@': 'an @ sign', ':': 'a colon', '_': 'an underscore', '"': 'a double quote', "'": 'a single quote',
}
const char = (code: number) => {
  const c = String.fromCodePoint(code)
  return NAMED[c] ?? (code < 33 || (code >= 0x7f && code < 0xa1) ? `character U+${code.toString(16).toUpperCase().padStart(4, '0')}` : `"${c}"`)
}

function set(n: AST.CharacterSet, flags: AST.Flags): string {
  switch (n.kind) {
    case 'any': return flags.dotAll ? 'any character' : 'any character except a line break'
    case 'digit': return n.negate ? 'any character except a digit' : 'a digit'
    case 'space': return n.negate ? 'any character except whitespace' : 'whitespace'
    case 'word': return n.negate ? 'any character except letters, digits and _' : 'a letter, digit or _'
    default: return `${n.negate ? 'any character without' : 'any character with'} the Unicode property ${n.key}${n.value ? `=${n.value}` : ''}`
  }
}

function member(e: AST.CharacterClass['elements'][number], flags: AST.Flags): string {
  if (e.type === 'Character') return char(e.value)
  if (e.type === 'CharacterClassRange') return `${String.fromCodePoint(e.min.value)} to ${String.fromCodePoint(e.max.value)}`
  if (e.type === 'CharacterSet') return set(e, flags)
  return e.raw
}

const list = (xs: string[]) => (xs.length < 2 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} or ${xs.at(-1)}`)

function times({ min, max, greedy }: AST.Quantifier): string {
  const base =
    min === 0 && max === 1 ? 'optional'
    : min === 0 && max === Infinity ? 'any number of times, or not at all'
    : min === 1 && max === Infinity ? 'one or more times'
    : min === max ? (min === 1 ? 'exactly once' : `exactly ${min} times`)
    : max === Infinity ? `${min} or more times`
    : `${min} to ${max} times`
  return greedy || min === max ? base : `${base}, as few as possible`
}

/** Describes a pattern piece by piece. Throws the engine's own message when it is invalid. */
export function explain(source: string, flags: string): Line[] {
  const parser = new RegExpParser({ ecmaVersion: 2025 })
  const f = parser.parseFlags(flags)
  const pattern = parser.parsePattern(source, 0, source.length, { unicode: f.unicode, unicodeSets: f.unicodeSets })
  const out: Line[] = []

  const alternatives = (alts: AST.Alternative[], depth: number) => {
    alts.forEach((a, i) => {
      if (alts.length > 1) out.push({ raw: a.raw, text: a.elements.length ? `Option ${i + 1}` : `Option ${i + 1}: nothing`, depth })
      elements(a.elements, depth + (alts.length > 1 ? 1 : 0))
    })
  }

  const elements = (els: readonly AST.Element[], depth: number) => {
    for (let i = 0; i < els.length; i++) {
      const e = els[i]
      if (e.type === 'Character') {
        // Read runs of plain characters as one piece of text.
        let j = i
        while (els[j + 1]?.type === 'Character') j++
        if (j > i) {
          const run = els.slice(i, j + 1) as AST.Character[]
          out.push({ raw: run.map((c) => c.raw).join(''), text: `The text "${run.map((c) => String.fromCodePoint(c.value)).join('')}"`, depth })
          i = j
          continue
        }
      }
      one(e, depth, '')
    }
  }

  const one = (e: AST.Element | AST.QuantifiableElement, depth: number, suffix: string, raw = e.raw) => {
    const say = (text: string) => out.push({ raw, text: text[0].toUpperCase() + text.slice(1) + suffix, depth })
    switch (e.type) {
      case 'Character': return say(char(e.value))
      case 'CharacterSet': return say(set(e, f))
      case 'CharacterClass':
        if (!e.elements.length) return say(e.negate ? 'any character' : 'nothing: an empty class never matches')
        return say(`${e.negate ? 'any character except' : 'one of'} ${list(e.elements.map((x) => member(x, f)))}`)
      case 'ExpressionCharacterClass': return say(`a character from the set ${e.raw}`)
      case 'Quantifier': return one(e.element, depth, `${suffix}, ${times(e)}`, e.raw)
      case 'CapturingGroup':
        say(e.name ? `capture as "${e.name}"` : 'capture this part')
        return alternatives(e.alternatives, depth + 1)
      case 'Group':
        say('group')
        return alternatives(e.alternatives, depth + 1)
      case 'Backreference': return say(`the same text that group ${e.ref} captured`)
      case 'Assertion':
        if (e.kind === 'start' || e.kind === 'end') return say(`${e.kind} of ${f.multiline ? 'a line' : 'the text'}`)
        if (e.kind === 'word') return say(e.negate ? 'not at the edge of a word' : 'the edge of a word')
        if (e.kind !== 'lookahead' && e.kind !== 'lookbehind') return
        say(`${e.negate ? 'must not be' : 'must be'} ${e.kind === 'lookahead' ? 'followed' : 'preceded'} by`)
        return alternatives(e.alternatives, depth + 1)
    }
  }
  alternatives(pattern.alternatives, 0)
  return out
}
