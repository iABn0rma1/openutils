/**
 * A strict JSON parser that keeps every literal exactly as written.
 * JSON.parse turns 12345678901234567890 into 12345678901234567000 and drops
 * duplicate keys; a formatter must do neither.
 */
export interface Member {
  key: string
  keyRaw: string
  value: Node
}
export type Node =
  | { type: 'object'; members: Member[] }
  | { type: 'array'; items: Node[] }
  | { type: 'string'; raw: string }
  | { type: 'number'; raw: string }
  | { type: 'boolean'; raw: string }
  | { type: 'null'; raw: string }

export interface Position {
  offset: number
  line: number
  column: number
}

export class JsonError extends Error {
  at: Position
  constructor(message: string, text: string, offset: number) {
    super(message)
    this.at = position(text, offset)
  }
}

export function position(text: string, offset: number): Position {
  const before = text.slice(0, offset)
  const line = before.split('\n').length
  return { offset, line, column: offset - before.lastIndexOf('\n') }
}

export interface Warning {
  message: string
  at: Position
}
export interface Parsed {
  root: Node
  warnings: Warning[]
}

const MAX_DEPTH = 1000
const MAX_WARNINGS = 20
const NUMBER = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y
const WORD = /[A-Za-z_$][\w$]*/y

export function parse(text: string): Parsed {
  let i = text.charCodeAt(0) === 0xfeff ? 1 : 0
  const warnings: Warning[] = []
  const fail = (message: string, at = i): never => {
    throw new JsonError(message, text, at)
  }
  const warn = (message: string, at: number) => {
    if (warnings.length < MAX_WARNINGS) warnings.push({ message, at: position(text, at) })
  }

  function space() {
    for (;;) {
      const c = text.charCodeAt(i)
      if (c === 32 || c === 10 || c === 13 || c === 9) i++
      else break
    }
    if (text[i] === '/' && (text[i + 1] === '/' || text[i + 1] === '*'))
      fail('JSON does not allow comments. Remove this one.')
  }

  function string(): string {
    const start = i++
    for (;;) {
      const c = text.charCodeAt(i)
      if (Number.isNaN(c)) fail('This string is never closed. Add a " at its end.', start)
      if (c === 34) break
      if (c === 10 || c === 13) fail('This string runs past the end of its line. Close it, or write the line break as \\n.', start)
      if (c < 32) fail('Control characters such as tabs must be escaped inside strings, for example \\t.')
      if (c === 92) {
        const e = text[i + 1]
        if (e === 'u') {
          if (!/^[0-9a-fA-F]{4}$/.test(text.slice(i + 2, i + 6))) fail('\\u must be followed by 4 hexadecimal digits.')
          i += 6
        } else if (e !== undefined && '"\\/bfnrt'.includes(e)) i += 2
        else fail(`\\${e ?? ''} is not a valid escape. To write a backslash, use \\\\.`)
      } else i++
    }
    i++
    return text.slice(start, i)
  }

  function value(depth: number): Node {
    if (depth > MAX_DEPTH) fail(`This document is nested more than ${MAX_DEPTH} levels deep.`)
    space()
    const c = text[i]
    if (c === '{') return object(depth)
    if (c === '[') return array(depth)
    if (c === '"') return { type: 'string', raw: string() }
    if (c === undefined) fail('The document ends here, but a value is still expected.')
    if (c === "'") fail('Strings need double quotes ("), not single quotes.')
    NUMBER.lastIndex = i
    const num = NUMBER.exec(text)
    if (num) {
      const start = i
      i += num[0].length
      if (/[\d.]/.test(text[i] ?? '')) {
        if (/^-?0\d/.test(text.slice(start, start + 3))) fail('Numbers cannot start with 0. Remove the zero, or use a string.', start)
        fail('This number is not complete or has an extra character.')
      }
      const n = Number(num[0])
      if (!Number.isFinite(n)) warn(`${num[0]} is too large for most programs to read as a number.`, start)
      else if (/^-?\d+$/.test(num[0]) && !Number.isSafeInteger(n))
        warn(`${num[0]} loses precision in JavaScript, which reads it as ${BigInt(n)}. Consider sending it as a string.`, start)
      return { type: 'number', raw: num[0] }
    }
    WORD.lastIndex = i
    const word = WORD.exec(text)?.[0]
    if (word === 'true' || word === 'false') return (i += word.length), { type: 'boolean', raw: word }
    if (word === 'null') return (i += 4), { type: 'null', raw: 'null' }
    if (word === 'True' || word === 'False') fail(`Use ${word.toLowerCase()}, in lower case. This looks like Python output.`)
    if (word === 'None' || word === 'undefined' || word === 'NaN' || word === 'Infinity') fail(`JSON has no ${word}. Use null instead.`)
    if (word) fail(`${word} needs double quotes around it.`)
    if (c === ',') fail('A value is missing before this comma.')
    if (c === '+' || c === '.') fail('Numbers must start with a digit or a minus sign.')
    return fail(`Expected a value, but found ${c}`)
  }

  function object(depth: number): Node {
    const open = i++
    const members: Member[] = []
    const seen = new Set<string>()
    space()
    if (text[i] === '}') return i++, { type: 'object', members }
    for (;;) {
      space()
      if (text[i] !== '"') {
        if (text[i] === undefined) fail('This { is never closed. Add a } to match it.', open)
        if (text[i] === "'") fail('Keys need double quotes ("), not single quotes.')
        WORD.lastIndex = i
        const w = WORD.exec(text)?.[0]
        fail(w ? `The key ${w} needs double quotes around it.` : `Expected a key in double quotes, but found ${text[i]}`)
      }
      const at = i
      const keyRaw = string()
      const key: string = JSON.parse(keyRaw)
      if (seen.has(key)) warn(`The key ${keyRaw} appears more than once in this object. Most programs keep only the last one.`, at)
      seen.add(key)
      space()
      if (text[i] !== ':') fail(`Expected a colon after the key ${keyRaw}.`)
      i++
      members.push({ key, keyRaw, value: value(depth + 1) })
      if (next('}', open)) return { type: 'object', members }
    }
  }

  function array(depth: number): Node {
    const open = i++
    const items: Node[] = []
    space()
    if (text[i] === ']') return i++, { type: 'array', items }
    for (;;) {
      items.push(value(depth + 1))
      if (next(']', open)) return { type: 'array', items }
    }
  }

  /** Reads the comma or closing bracket after an entry. True when closed. */
  function next(close: '}' | ']', open: number): boolean {
    space()
    const c = text[i]
    if (c === close) return i++, true
    if (c === undefined) fail(`This ${text[open]} is never closed. Add a ${close} to match it.`, open)
    if (c !== ',') {
      if (c === '}' || c === ']') fail(`This ${c} does not match the ${text[open]} it closes. Expected ${close}.`)
      fail('A comma is missing before this.')
    }
    const comma = i++
    space()
    if (text[i] === close) fail('Remove the trailing comma. JSON does not allow one before a closing bracket.', comma)
    return false
  }

  const root = value(0)
  space()
  if (i < text.length) fail('There is extra content after the end of the document.')
  return { root, warnings }
}

const byKey = (a: Member, b: Member) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0)

export function format(node: Node, indent: string, sortKeys = false): string {
  const out: string[] = []
  const walk = (n: Node, pad: string) => {
    if (n.type === 'object') {
      if (!n.members.length) return void out.push('{}')
      const inner = pad + indent
      out.push('{\n')
      ;(sortKeys ? n.members.toSorted(byKey) : n.members).forEach((m, k) => {
        out.push(k ? ',\n' : '', inner, m.keyRaw, ': ')
        walk(m.value, inner)
      })
      out.push('\n', pad, '}')
    } else if (n.type === 'array') {
      if (!n.items.length) return void out.push('[]')
      const inner = pad + indent
      out.push('[\n')
      n.items.forEach((v, k) => {
        out.push(k ? ',\n' : '', inner)
        walk(v, inner)
      })
      out.push('\n', pad, ']')
    } else out.push(n.raw)
  }
  walk(node, '')
  return out.join('')
}

export function minify(node: Node, sortKeys = false): string {
  const out: string[] = []
  const walk = (n: Node) => {
    if (n.type === 'object') {
      out.push('{')
      ;(sortKeys ? n.members.toSorted(byKey) : n.members).forEach((m, k) => {
        out.push(k ? ',' : '', m.keyRaw, ':')
        walk(m.value)
      })
      out.push('}')
    } else if (n.type === 'array') {
      out.push('[')
      n.items.forEach((v, k) => {
        if (k) out.push(',')
        walk(v)
      })
      out.push(']')
    } else out.push(n.raw)
  }
  walk(node)
  return out.join('')
}

const IDENT = /^[A-Za-z_][A-Za-z0-9_]*$/
/** Adds one step to a JSONPath. */
export const step = (path: string, key: string | number) =>
  typeof key === 'number' ? `${path}[${key}]` : IDENT.test(key) ? `${path}.${key}` : `${path}[${JSON.stringify(key)}]`
