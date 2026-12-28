import type { Profile } from './github'

const HOUR = 3_600_000
const key = (name: string) => `openutils:gh:${name.toLowerCase()}`

/** A profile this tab read in the last hour. GitHub limits how often one network can ask. */
export function recall(name: string): Profile | null {
  try {
    const p = JSON.parse(sessionStorage.getItem(key(name)) ?? 'null') as Profile | null
    return p && Date.now() - p.fetchedAt < HOUR ? p : null
  } catch {
    return null
  }
}

export function remember(name: string, p: Profile) {
  try {
    sessionStorage.setItem(key(name), JSON.stringify(p))
  } catch {
    /* Storage is full or blocked: the next visit asks GitHub again. */
  }
}
