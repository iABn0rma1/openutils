import DOMPurify from 'dompurify'

const cache = new Map<string, string>()
let ready = false

/** Documents can arrive through a share link, so their HTML is never trusted. */
export function sanitize(html: string): string {
  // While prerendering there is no DOM, and the only input is our own welcome text.
  if (typeof window === 'undefined') return html
  if (!ready) {
    DOMPurify.addHook('afterSanitizeAttributes', (n) => {
      if (n.tagName === 'A' && !n.getAttribute('href')?.startsWith('#')) {
        n.setAttribute('target', '_blank')
        n.setAttribute('rel', 'noopener noreferrer')
      }
    })
    ready = true
  }
  let out = cache.get(html)
  if (out === undefined) {
    out = DOMPurify.sanitize(html, {
      USE_PROFILES: { html: true },
      FORBID_TAGS: ['style', 'form', 'button', 'textarea', 'select', 'audio', 'video', 'dialog'],
      FORBID_ATTR: ['style'],
    })
    if (cache.size > 2000) cache.clear()
    cache.set(html, out)
  }
  return out
}
