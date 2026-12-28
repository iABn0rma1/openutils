import { useMemo, useState } from 'react'
import type { Node } from './parse'
import { shape, type Block } from './shape'

/** The whole document at a glance. Choosing a block opens it as a query. */
export function ShapeView({ root, onPick }: { root: Node; onPick: (path: string) => void }) {
  const { blocks, columns, hidden } = useMemo(() => shape(root), [root])
  const [at, setAt] = useState<Block | null>(null)
  const width = 100 / columns
  return (
    <div className="p-3">
      <div role="group" aria-label="Map of your JSON" className="relative h-96 lg:h-[33rem]" onPointerLeave={() => setAt(null)}>
        {blocks.map((b) => (
          <button key={b.path} type="button" tabIndex={b.height > 3 ? 0 : -1} aria-label={`${b.path}: ${b.value.slice(0, 80)}`} className={`shape-block t-${b.type}`}
            style={{ left: `${b.depth * width}%`, width: `${b.leaf ? 100 - b.depth * width : width}%`, top: `${b.top}%`, height: `${b.height}%`, '--d': b.depth } as React.CSSProperties}
            onPointerEnter={() => setAt(b)} onFocus={() => setAt(b)} onClick={() => onPick(b.path)}>
            {b.height > 3.6 && <span className="absolute inset-x-2 top-1/2 flex -translate-y-1/2 gap-2 truncate text-[13px] leading-tight"><strong>{b.label}</strong>{b.leaf && <span className="truncate font-mono">{b.value}</span>}</span>}
          </button>
        ))}
      </div>
      <p className="mt-3 flex min-h-10 flex-wrap items-baseline gap-x-3 text-sm">
        {at ? <><strong className="font-mono break-all">{at.path}</strong><span className="line-clamp-1 font-mono text-soft">{at.value}</span></> : <span className="text-soft">Each block is as tall as the data inside it. Click one to query it.{hidden > 0 && ` ${hidden.toLocaleString('en-US')} values are too small to draw.`}</span>}
      </p>
    </div>
  )
}
