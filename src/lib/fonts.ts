const base64 = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result).split(',')[1])
    r.onerror = () => reject(r.error)
    r.readAsDataURL(blob)
  })

const bare = (s: string) => s.replace(/["']/g, '')

/** Every font rule on the page for these families. */
const faces = (wanted: readonly string[]) =>
  [...document.styleSheets].flatMap((s) => {
    try {
      return [...s.cssRules]
    } catch {
      return []
    }
  }).filter((r): r is CSSFontFaceRule => r instanceof CSSFontFaceRule && wanted.includes(bare(r.style.getPropertyValue('font-family'))))

const address = (r: CSSFontFaceRule) => {
  const url = /url\(["']?([^"')]+\.woff2)["']?\)/.exec(r.style.getPropertyValue('src'))?.[1]
  return url && new URL(url, r.parentStyleSheet?.href ?? location.href).href
}

/** Font families as links back to this site, for previews shown inside it. */
export const linkFonts = (wanted: readonly string[]) =>
  faces(wanted).map((r) => (address(r) ? r.cssText.replace(/src:[^;]+;/, `src: url("${address(r)}") format("woff2");`) : '')).join('\n')

/** Font families packed into CSS, for files that have to look right anywhere. Only alphabets that the page has loaded are included. */
export async function packFonts(wanted: readonly string[]): Promise<string> {
  const loaded = [...document.fonts].filter((f) => f.status === 'loaded')
  const out = faces(wanted)
    .filter((r) => {
      const family = bare(r.style.getPropertyValue('font-family'))
      return loaded.some((f) =>
        bare(f.family) === family && f.style === (r.style.getPropertyValue('font-style') || 'normal') && f.weight === r.style.getPropertyValue('font-weight') &&
        f.unicodeRange.replace(/\s/g, '').toLowerCase() === (r.style.getPropertyValue('unicode-range') || 'U+0-10FFFF').replace(/\s/g, '').toLowerCase())
    })
    .map(async (r) => {
      const url = address(r)
      if (!url) return ''
      const res = await fetch(url)
      if (!res.ok) return ''
      return r.cssText.replace(/src:[^;]+;/, `src: url(data:font/woff2;base64,${await base64(await res.blob())}) format("woff2");`)
    })
  return (await Promise.all(out)).join('\n')
}
