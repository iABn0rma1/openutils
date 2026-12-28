const load = (svg: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
    const img = new Image()
    const done = (f: () => void) => () => (URL.revokeObjectURL(url), f())
    img.onload = done(() => resolve(img))
    img.onerror = done(() => reject(new Error('not a picture')))
    img.src = url
  })

/** Draws both versions and returns the share of drawn pixels that visibly differ, or null if they cannot be drawn. */
export async function difference(before: string, after: string): Promise<number | null> {
  try {
    const [a, b] = await Promise.all([load(before), load(after)])
    const ratio = a.naturalWidth && a.naturalHeight ? a.naturalWidth / a.naturalHeight : 1
    const w = Math.max(1, Math.round(480 * Math.min(1, ratio)))
    const h = Math.max(1, Math.round(480 / Math.max(1, ratio)))
    const pixels = (img: HTMLImageElement) => {
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const c = canvas.getContext('2d', { willReadFrequently: true })!
      c.drawImage(img, 0, 0, w, h)
      return c.getImageData(0, 0, w, h).data
    }
    const [x, y] = [pixels(a), pixels(b)]
    let drawn = 0
    let changed = 0
    for (let i = 0; i < x.length; i += 4) {
      if (!x[i + 3] && !y[i + 3]) continue
      drawn++
      // Colour under a see-through pixel does not show, so weigh it by how solid it is.
      const off = Math.max(Math.abs(x[i + 3] - y[i + 3]), ...[0, 1, 2].map((k) => Math.abs(x[i + k] * x[i + 3] - y[i + k] * y[i + 3]) / 255))
      if (off > 32) changed++
    }
    return drawn ? changed / drawn : null
  } catch {
    return null
  }
}
