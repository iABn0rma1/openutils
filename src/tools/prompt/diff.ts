export interface Part { kind: 'same' | 'added' | 'removed'; text: string }

/** More comparisons than this would freeze the page, so longer texts are compared by line. */
const LIMIT = 4_000_000

/** Compares two texts word by word. */
export function compare(before: string, after: string): Part[] {
  const split = (s: string) => s.match(/\s+|[\p{L}\p{N}_]+|[^\s\p{L}\p{N}_]/gu) ?? []
  let [a, b]: string[][] = [split(before), split(after)]
  if (a.length * b.length > LIMIT) [a, b] = [before.split(/(?<=\n)/), after.split(/(?<=\n)/)]
  let start = 0
  while (start < a.length && start < b.length && a[start] === b[start]) start++
  let end = 0
  while (end < a.length - start && end < b.length - start && a[a.length - 1 - end] === b[b.length - 1 - end]) end++

  const out: Part[] = []
  const push = (kind: Part['kind'], text: string) => {
    const last = out.at(-1)
    if (last?.kind === kind) last.text += text
    else if (text) out.push({ kind, text })
  }
  push('same', a.slice(0, start).join(''))
  const x = a.slice(start, a.length - end)
  const y = b.slice(start, b.length - end)
  if (x.length * y.length > LIMIT) (push('removed', x.join('')), push('added', y.join('')))
  else {
    // The longest run of shared words, worked out from the end.
    const w = y.length + 1
    const best = new Uint32Array((x.length + 1) * w)
    for (let i = x.length - 1; i >= 0; i--) for (let j = y.length - 1; j >= 0; j--) best[i * w + j] = x[i] === y[j] ? best[(i + 1) * w + j + 1] + 1 : Math.max(best[(i + 1) * w + j], best[i * w + j + 1])
    let i = 0
    let j = 0
    while (i < x.length || j < y.length) {
      if (i < x.length && j < y.length && x[i] === y[j]) (push('same', x[i++]), j++)
      else if (i < x.length && (j >= y.length || best[(i + 1) * w + j] >= best[i * w + j + 1])) push('removed', x[i++])
      else push('added', y[j++])
    }
  }
  push('same', a.slice(a.length - end).join(''))
  return tidy(out)
}

/** Joins changes that only a space separates, so whole phrases are shown instead of alternating words. */
function tidy(parts: Part[]): Part[] {
  const out: Part[] = []
  let removed = ''
  let added = ''
  const flush = () => {
    if (removed) out.push({ kind: 'removed', text: removed })
    if (added) out.push({ kind: 'added', text: added })
    removed = added = ''
  }
  parts.forEach((p, i) => {
    if (p.kind === 'removed') removed += p.text
    else if (p.kind === 'added') added += p.text
    else if (removed && added && i < parts.length - 1 && /^[^\S\n]+$/.test(p.text)) (removed += p.text, added += p.text)
    else (flush(), out.push(p))
  })
  flush()
  return out
}
