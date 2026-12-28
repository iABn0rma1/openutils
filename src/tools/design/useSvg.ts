import { useEffect, useRef, useState } from 'react'
import { byteLength } from '../../lib/bytes'
import { CancelledError, TimedWorker, TimeoutError } from '../../lib/timedWorker'
import { difference } from './compare'
import { SAMPLE_SVG } from './sample'
import type { SvgOptions } from './svg'
import type { SvgReply } from './worker'

export interface SvgDone { svg: string; notes: string[]; before: number; after: number; changed: number | null }
export type SvgState = ReturnType<typeof useSvg>

const MAX = 3_000_000

/** The original as a picture. One copied out of a web page may lack the xmlns attribute that pictures need. */
export const drawable = (svg: string) => (/<svg\b[^>]*\sxmlns\s*=/i.test(svg) ? svg : svg.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"'))

export function useSvg() {
  const [source, setSourceText] = useState(SAMPLE_SVG)
  const [name, setName] = useState('sailing-boat.svg')
  const [options, setOptions] = useState<SvgOptions>({ precision: 3, keepIds: false, fluid: false, noScripts: false })
  const [result, setResult] = useState<SvgDone | null>(null)
  const [problem, setProblem] = useState('')
  const [active, setActive] = useState(false)
  const worker = useRef<TimedWorker<{ svg: string; options: SvgOptions }, SvgReply>>(undefined)

  useEffect(() => () => worker.current?.stop(), [])
  useEffect(() => {
    if (!active) return
    if (!source.trim()) return (setResult(null), setProblem(''))
    if (source.length > MAX) return (setResult(null), setProblem('This file is over 3 MB, which is too large to shrink here.'))
    let live = true
    const t = setTimeout(async () => {
      worker.current ??= new TimedWorker(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), 10_000)
      try {
        const r = await worker.current.run({ svg: source, options })
        if (!live) return
        if ('problem' in r) return (setResult(null), setProblem(r.problem))
        const changed = await difference(drawable(source), r.svg)
        if (live) (setResult({ ...r, before: byteLength(source), after: byteLength(r.svg), changed }), setProblem(''))
      } catch (e) {
        if (!live || e instanceof CancelledError) return
        setResult(null)
        setProblem(e instanceof TimeoutError ? 'Stopped after 10 seconds. This file is too complex to shrink here.' : (e as Error).message)
      }
    }, 150)
    return () => {
      live = false
      clearTimeout(t)
    }
  }, [active, source, options])

  const setSource = (s: string, file = 'picture.svg') => (setSourceText(s), setName(file))
  return {
    source, name, options, result, problem, setOptions, setSource: (s: string) => setSource(s),
    /** Nothing loads until the tool is first opened. */
    start: () => setActive(true),
    sample: () => setSource(SAMPLE_SVG, 'sailing-boat.svg'),
    open: async (f?: File) => {
      if (!f) return
      if (f.size > MAX) return (setResult(null), setProblem('This file is over 3 MB, which is too large to shrink here.'))
      setSource(await f.text(), f.name)
    },
  }
}
