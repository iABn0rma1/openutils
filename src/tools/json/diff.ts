import { minify, step, type Node } from './parse'

export interface Change {
  kind: 'added' | 'removed' | 'changed'
  path: string
  before?: string
  after?: string
}

/** 1.0 and 1 are equal, but large integers are compared digit by digit. */
function number(raw: string): string {
  const n = Number(raw)
  return /^-?\d+$/.test(raw) && !Number.isSafeInteger(n) ? raw : Number.isFinite(n) ? String(n) : raw
}

/** Text that is equal for two values exactly when the values are equal. */
function canon(n: Node, cache: Map<Node, string>): string {
  let s = cache.get(n)
  if (s !== undefined) return s
  if (n.type === 'object') {
    const last = new Map(n.members.map((m) => [m.key, m.value]))
    s = `{${[...last.keys()].sort().map((k) => `${JSON.stringify(k)}:${canon(last.get(k)!, cache)}`).join(',')}}`
  } else if (n.type === 'array') s = `[${n.items.map((x) => canon(x, cache)).join(',')}]`
  else if (n.type === 'number') s = number(n.raw)
  else if (n.type === 'string') s = JSON.stringify(JSON.parse(n.raw))
  else s = n.raw
  cache.set(n, s)
  return s
}

/** Index pairs of items that are the same in both lists (longest common subsequence). */
function matches(a: string[], b: string[]): [number, number][] {
  let start = 0
  while (start < a.length && start < b.length && a[start] === b[start]) start++
  let ea = a.length
  let eb = b.length
  while (ea > start && eb > start && a[ea - 1] === b[eb - 1]) ea--, eb--
  const out: [number, number][] = Array.from({ length: start }, (_, i) => [i, i])
  const n = ea - start
  const m = eb - start
  if (n * m <= 4_000_000) {
    const w = m + 1
    const len = new Uint32Array((n + 1) * w)
    for (let i = n - 1; i >= 0; i--)
      for (let j = m - 1; j >= 0; j--)
        len[i * w + j] =
          a[start + i] === b[start + j] ? len[(i + 1) * w + j + 1] + 1 : Math.max(len[(i + 1) * w + j], len[i * w + j + 1])
    for (let i = 0, j = 0; i < n && j < m; )
      if (a[start + i] === b[start + j]) out.push([start + i++, start + j++])
      else if (len[(i + 1) * w + j] >= len[i * w + j + 1]) i++
      else j++
  }
  for (let k = 0; k < a.length - ea; k++) out.push([ea + k, eb + k])
  return out
}

export function diff(a: Node, b: Node): Change[] {
  const cache = new Map<Node, string>()
  const out: Change[] = []
  const walk = (x: Node, y: Node, path: string) => {
    if (canon(x, cache) === canon(y, cache)) return
    if (x.type === 'object' && y.type === 'object') {
      const left = new Map(x.members.map((m) => [m.key, m.value]))
      const right = new Map(y.members.map((m) => [m.key, m.value]))
      for (const [k, v] of left) {
        const other = right.get(k)
        if (other) walk(v, other, step(path, k))
        else out.push({ kind: 'removed', path: step(path, k), before: minify(v) })
      }
      for (const [k, v] of right) if (!left.has(k)) out.push({ kind: 'added', path: step(path, k), after: minify(v) })
    } else if (x.type === 'array' && y.type === 'array') {
      const pairs = matches(x.items.map((n) => canon(n, cache)), y.items.map((n) => canon(n, cache)))
      let i = 0
      let j = 0
      for (const [mi, mj] of [...pairs, [x.items.length, y.items.length]]) {
        // Between two unchanged items, pair leftovers in order and report the rest.
        while (i < mi && j < mj) walk(x.items[i++], y.items[j], step(path, j++))
        for (; i < mi; i++) out.push({ kind: 'removed', path: step(path, i), before: minify(x.items[i]) })
        for (; j < mj; j++) out.push({ kind: 'added', path: step(path, j), after: minify(y.items[j]) })
        i = mi + 1
        j = mj + 1
      }
    } else out.push({ kind: 'changed', path, before: minify(x), after: minify(y) })
  }
  walk(a, b, '$')
  return out
}
