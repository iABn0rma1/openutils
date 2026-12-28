const SIZE = 480

/** Cuts a square from the middle of a picture and packs it into text, so it can live inside the page. */
export async function packPhoto(from: Blob | string): Promise<string> {
  const url = typeof from === 'string' ? from : URL.createObjectURL(from)
  try {
    const img = new Image()
    if (typeof from === 'string') (img.crossOrigin = 'anonymous', img.referrerPolicy = 'no-referrer')
    img.src = url
    await img.decode()
    const side = Math.min(img.naturalWidth, img.naturalHeight)
    if (!side) throw new Error('empty picture')
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = SIZE
    const c = canvas.getContext('2d')!
    c.fillStyle = '#ffffff'
    c.fillRect(0, 0, SIZE, SIZE)
    c.imageSmoothingQuality = 'high'
    c.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, SIZE, SIZE)
    return canvas.toDataURL('image/jpeg', 0.86)
  } finally {
    if (typeof from !== 'string') URL.revokeObjectURL(url)
  }
}
