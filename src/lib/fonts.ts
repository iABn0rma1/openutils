const base64 = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result).split(',')[1])
    r.onerror = () => reject(r.error)
    r.readAsDataURL(blob)
  })

/** Font families packed into CSS, for files that have to look right anywhere. Only alphabets that the page has loaded are included. */
export async function packFonts(wanted: readonly string[]): Promise<string> {
  const loaded = [...document.fonts].filter((f) => f.status === 'loaded')
  const rules = [...document.styleSheets].flatMap((s) => {
    try {
      return [...s.cssRules]
    } catch {
      return []
    }
  })
  const bare = (s: string) => s.replace(/["']/g, '')
  const out = rules
    .filter((r): r is CSSFontFaceRule => r instanceof CSSFontFaceRule)
    .filter((r) => {
      const family = bare(r.style.getPropertyValue('font-family'))
      return wanted.includes(family) && loaded.some((f) =>
        bare(f.family) === family && f.style === (r.style.getPropertyValue('font-style') || 'normal') && f.weight === r.style.getPropertyValue('font-weight') &&
        f.unicodeRange.replace(/\s/g, '').toLowerCase() === (r.style.getPropertyValue('unicode-range') || 'U+0-10FFFF').replace(/\s/g, '').toLowerCase())
    })
    .map(async (r) => {
      const src = r.style.getPropertyValue('src')
      const url = /url\(["']?([^"')]+\.woff2)["']?\)/.exec(src)?.[1]
      if (!url) return ''
      const res = await fetch(new URL(url, r.parentStyleSheet?.href ?? location.href))
      if (!res.ok) return ''
      return r.cssText.replace(/src:[^;]+;/, `src: url(data:font/woff2;base64,${await base64(await res.blob())}) format("woff2");`)
    })
  return (await Promise.all(out)).join('\n')
}
