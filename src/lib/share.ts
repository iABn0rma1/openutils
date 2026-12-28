import lz from 'lz-string'

/** Links longer than this get cut off by chat apps and some browsers. */
const MAX_LINK = 16_000

/** State goes after the #, which browsers never send to a server. */
export function makeShareLink(state: unknown): string | null {
  const packed = lz.compressToEncodedURIComponent(JSON.stringify(state))
  const link = `${location.origin}${location.pathname}#s=${packed}`
  return link.length > MAX_LINK ? null : link
}

const HANDOFF = 'openutils:handoff'

/** Opens a tool with some input. It travels in this tab's own storage, never in the address. */
export function openTool(path: string, state: Record<string, string>) {
  try {
    sessionStorage.setItem(HANDOFF, JSON.stringify({ path, state }))
  } catch {
    /* Storage is blocked: the tool opens empty. */
  }
  location.assign(path)
}

function takeHandoff(): any {
  const raw = sessionStorage.getItem(HANDOFF)
  if (!raw) return null
  sessionStorage.removeItem(HANDOFF)
  const { path, state } = JSON.parse(raw)
  return path === location.pathname ? state : null
}

/** Returns the shared fields that are strings; anything else in the link is ignored. */
export function readShare<K extends string>(keys: readonly K[]): Partial<Record<K, string>> | null {
  const m = /^#s=(.+)$/.exec(location.hash)
  try {
    const data = m ? JSON.parse(lz.decompressFromEncodedURIComponent(m[1]) || 'null') : takeHandoff()
    if (!data || typeof data !== 'object') return null
    const out: Partial<Record<K, string>> = {}
    for (const k of keys) if (typeof data[k] === 'string') out[k] = data[k]
    return out
  } catch {
    return null
  }
}
