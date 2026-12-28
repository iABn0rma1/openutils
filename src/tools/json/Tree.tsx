import { useState } from 'react'
import { markUsed } from '../../components/ui'
import { step, type Node } from './parse'

const PAGE = 100
const color = { string: 'text-(--t-str)', number: 'text-(--t-num)', boolean: 'text-(--t-atom)', null: 'text-(--t-atom)' }

function Branch({ node, name, path, depth }: { node: Node; name?: string | number; path: string; depth: number }) {
  const [open, setOpen] = useState(depth < 2)
  const [shown, setShown] = useState(PAGE)
  const [copied, setCopied] = useState(false)
  const label = name === undefined ? '$' : name

  const copy = (
    <button
      type="button"
      className="rounded px-1.5 text-xs text-soft opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 hover:text-accent [@media(hover:none)]:opacity-100"
      title={path}
      onClick={() =>
        navigator.clipboard.writeText(path).then(
          () => (setCopied(true), markUsed(), setTimeout(() => setCopied(false), 1200)),
          () => {},
        )
      }
    >
      {copied ? 'Copied' : 'Copy path'}
    </button>
  )

  if (node.type !== 'object' && node.type !== 'array')
    return (
      <li className="group flex items-baseline gap-2 py-0.5 pl-5">
        <span className="shrink-0 text-(--t-key)">{label}</span>
        <span className={`min-w-0 break-words ${color[node.type]}`}>{node.raw}</span>
        {copy}
      </li>
    )

  const size = node.type === 'object' ? node.members.length : node.items.length
  const noun = node.type === 'object' ? (size === 1 ? 'key' : 'keys') : size === 1 ? 'item' : 'items'
  const entries =
    node.type === 'object'
      ? node.members.slice(0, shown).map((m) => [m.key, m.value] as const)
      : node.items.slice(0, shown).map((v, i) => [i, v] as const)
  return (
    <li>
      <div className="group flex items-baseline gap-2 py-0.5">
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex items-baseline gap-2 rounded text-left">
          <span aria-hidden="true" className={`inline-block w-3 text-soft ${open ? 'rotate-90' : ''}`}>›</span>
          <span className="text-(--t-key)">{label}</span>
          <span className="text-soft">{node.type === 'object' ? '{ }' : '[ ]'} {size} {noun}</span>
        </button>
        {copy}
      </div>
      {open && size > 0 && (
        <ul className="ml-1.5 border-l border-line pl-3">
          {entries.map(([k, v], i) => (
            <Branch key={i} node={v} name={k} path={step(path, k)} depth={depth + 1} />
          ))}
          {shown < size && (
            <li className="py-1 pl-5">
              <button type="button" className="text-accent underline underline-offset-2" onClick={() => setShown(shown + PAGE * 5)}>
                Show more ({size - shown} left)
              </button>
            </li>
          )}
        </ul>
      )}
    </li>
  )
}

export function Tree({ root }: { root: Node }) {
  return (
    <ul className="font-mono text-[13.5px]">
      <Branch node={root} path="$" depth={0} />
    </ul>
  )
}
