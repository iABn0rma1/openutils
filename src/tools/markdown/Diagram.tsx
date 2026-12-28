import { useEffect, useState } from 'react'
import { STYLES, type StyleId } from './styles'

let count = 0
let queue: Promise<unknown> = Promise.resolve()
const drawn = new Map<string, string>()

/** One at a time, because Mermaid's settings are shared by every diagram. */
function draw(code: string, style: StyleId): Promise<string> {
  const key = `${style}\n${code}`
  const job = queue.then(async () => {
    const done = drawn.get(key)
    if (done) return done
    const { default: mermaid } = await import('mermaid')
    await document.fonts.ready
    const theme = STYLES.find((s) => s.id === style)!.diagram
    mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme: 'base', themeVariables: theme, fontFamily: theme.fontFamily, suppressErrorRendering: true })
    await mermaid.parse(code)
    const { svg } = await mermaid.render(`diagram-${++count}`, code)
    if (drawn.size > 100) drawn.clear()
    drawn.set(key, svg)
    return svg
  })
  queue = job.catch(() => {})
  return job
}

export function Diagram({ code, style, quiet }: { code: string; style: StyleId; quiet?: boolean }) {
  const [svg, setSvg] = useState('')
  const [error, setError] = useState('')
  useEffect(() => {
    if (quiet) return
    let live = true
    const t = setTimeout(() => {
      draw(code, style).then(
        (s) => live && (setSvg(s), setError('')),
        (e: Error) => live && setError(e.message),
      )
    }, 150)
    return () => {
      live = false
      clearTimeout(t)
    }
  }, [code, style, quiet])
  // The last good drawing stays up while the text is being edited.
  return (
    <>
      {svg ? <div className="diagram" role="img" aria-label="Diagram" dangerouslySetInnerHTML={{ __html: svg }} /> : !error && <div className="diagram" style={{ color: 'var(--p-soft)', padding: '2em 0' }}>Drawing the diagram…</div>}
      {error && <pre data-error=""><code>{`This diagram has a mistake:\n${error}`}</code></pre>}
    </>
  )
}
