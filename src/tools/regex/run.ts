export interface Hit {
  index: number
  text: string
  groups: { name: string; text: string | undefined }[]
}
export interface Case {
  text: string
  shouldMatch: boolean
}
export interface Job {
  source: string
  flags: string
  text: string
  replacement: string
  cases: Case[]
}
export interface Report {
  hits: Hit[]
  more: boolean
  replaced: string
  /** Whether the pattern matched each case. */
  cases: boolean[]
}

export const MAX_HITS = 1000

export function run(job: Job): Report {
  const re = new RegExp(job.source, job.flags)
  const names: string[] = []
  const hits: Hit[] = []
  let more = false
  const add = (m: RegExpExecArray) => {
    if (!names.length && m.groups) {
      // Named groups share numbers with unnamed ones; read the names from the pattern in order.
      const order = groupNames(job.source)
      order.forEach((n, i) => (names[i] = n))
    }
    hits.push({
      index: m.index,
      text: m[0],
      groups: m.slice(1).map((text, i) => ({ name: names[i] || String(i + 1), text })),
    })
  }
  if (re.global) {
    for (const m of job.text.matchAll(re)) {
      if (hits.length === MAX_HITS) {
        more = true
        break
      }
      add(m)
    }
  } else {
    const m = re.exec(job.text)
    if (m) add(m)
  }
  return {
    hits,
    more,
    replaced: job.text.replace(new RegExp(job.source, job.flags), job.replacement),
    // A fresh expression each time, because g and y remember where they stopped.
    cases: job.cases.map((c) => new RegExp(job.source, job.flags).test(c.text)),
  }
}

/** Name of each capturing group in order, or '' when it has none. */
export function groupNames(source: string): string[] {
  const out: string[] = []
  let inClass = false
  for (let i = 0; i < source.length; i++) {
    const c = source[i]
    if (c === '\\') i++
    else if (inClass) inClass = c !== ']'
    else if (c === '[') inClass = true
    else if (c === '(') {
      if (source[i + 1] !== '?') out.push('')
      else {
        const m = /^\?<([^=!>][^>]*)>/.exec(source.slice(i + 1))
        if (m) out.push(m[1])
      }
    }
  }
  return out
}
