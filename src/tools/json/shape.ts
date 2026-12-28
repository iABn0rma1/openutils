import { step, type Node } from './parse'

export interface Block { path: string; label: string; value: string; type: Node['type']; depth: number; top: number; height: number; leaf: boolean }
export interface Shape { blocks: Block[]; columns: number; hidden: number }

const DEEPEST = 7
const MOST = 700
/** Shorter than this, a block could not be seen or clicked. */
const SMALLEST = 0.4

const children = (n: Node): [string | number, Node][] =>
  n.type === 'object' ? n.members.map((m) => [m.key, m.value]) : n.type === 'array' ? n.items.map((v, i) => [i, v]) : []

/** Lays a document out as nested blocks. A block is as tall as the number of values inside it. Sizes are percentages. */
export function shape(root: Node): Shape {
  const sizes = new Map<Node, number>()
  // Loops rather than recursion, so deeply nested documents do not overflow the stack.
  const order: Node[] = [root]
  for (let i = 0; i < order.length; i++) for (const [, c] of children(order[i])) order.push(c)
  for (const n of order.reverse()) sizes.set(n, Math.max(1, children(n).reduce((sum, [, c]) => sum + sizes.get(c)!, 0)))

  const blocks: Block[] = []
  let hidden = 0
  const queue = [{ node: root, path: '$', label: 'root', depth: 0, top: 0, height: 100 }]
  for (let i = 0; i < queue.length; i++) {
    const { node, path, label, depth, top, height } = queue[i]
    if (blocks.length >= MOST || height < SMALLEST || depth >= DEEPEST) {
      hidden += sizes.get(node)!
      continue
    }
    const kids = children(node)
    const value = node.type === 'object' ? `${kids.length} ${kids.length === 1 ? 'key' : 'keys'}` : node.type === 'array' ? `${kids.length} ${kids.length === 1 ? 'item' : 'items'}` : (node as { raw: string }).raw
    blocks.push({ path, label, value, type: node.type, depth, top, height, leaf: !kids.length })
    let y = top
    for (const [key, child] of kids) {
      const h = (height * sizes.get(child)!) / sizes.get(node)!
      queue.push({ node: child, path: step(path, key), label: String(key), depth: depth + 1, top: y, height: h })
      y += h
    }
  }
  return { blocks, hidden, columns: Math.max(...blocks.map((b) => b.depth)) + 1 }
}
