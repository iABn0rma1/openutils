import { site } from '../../site'
import type { Profile } from './github'
import { OTHER, plural, type Report } from './report'
import { grow } from './rings'

const W = 1200
const H = 630
const FONT = "'Schibsted Grotesk Variable', sans-serif"

/** A picture of the report, at the size social sites use for previews. */
export async function drawCard({ user }: Profile, report: Report): Promise<Blob> {
  await document.fonts.ready
  const canvas = document.createElement('canvas')
  canvas.width = W * 2
  canvas.height = H * 2
  const c = canvas.getContext('2d')!
  c.scale(2, 2)
  const glow = c.createRadialGradient(880, 315, 0, 880, 315, 620)
  glow.addColorStop(0, '#46301f')
  glow.addColorStop(1, '#150e0a')
  c.fillStyle = glow
  c.fillRect(0, 0, W, H)

  const { rings, dots } = grow(user.login, report.years)
  c.save()
  c.translate(566, 0)
  c.scale(630 / 680, 630 / 680)
  ;[...rings].reverse().forEach((r, k) => {
    const i = rings.length - 1 - k
    const p = new Path2D(r.outer)
    c.fillStyle = i % 2 ? '#3a281b' : '#452f1f'
    c.fill(p)
    c.lineWidth = k ? 1.4 : 5
    c.strokeStyle = k ? '#6d4d35' : '#8a6242'
    c.stroke(p)
    c.lineWidth = 0.7
    c.strokeStyle = '#5b402b'
    r.grain.forEach((g) => c.stroke(new Path2D(g)))
  })
  const colors = new Map(report.languages.map((l) => [l.name, l.color]))
  for (const d of dots) {
    c.beginPath()
    c.arc(d.x, d.y, d.r, 0, 7)
    c.fillStyle = colors.get(d.repo.language ?? '') ?? OTHER
    c.fill()
    c.lineWidth = 1.5
    c.strokeStyle = '#2a1c12'
    c.stroke()
  }
  c.restore()

  /** Shrinks the type, then shortens the text, until it fits. */
  const write = (text: string, y: number, size: number, weight: number, color: string, max = 500) => {
    c.fillStyle = color
    let s = size
    const set = () => (c.font = `${weight} ${s}px ${FONT}`)
    for (set(); c.measureText(text).width > max && s > size * 0.6; ) (s -= 1), set()
    let t = text
    while (c.measureText(t).width > max && t.length > 1) t = `${t.replace(/…$/, '').slice(0, -1)}…`
    c.fillText(t, 60, y)
  }
  write(user.name || user.login, 142, 64, 800, '#fbf3ea')
  write(`@${user.login}`, 184, 26, 500, '#cdb9a6')
  write(plural(report.stars, 'star'), 286, 46, 800, '#ffb547')
  write(`${plural(report.own.length, 'repository', 'repositories')} over ${plural(report.years.length, 'year')}`, 332, 26, 600, '#fbf3ea')
  if (report.languages.length) write(`Mostly ${report.languages.filter((l) => l.name !== 'Other').slice(0, 2).map((l) => l.name).join(' and ')}`, 370, 26, 600, '#fbf3ea')
  write('Each ring is a year. Each dot is a repository.', 520, 20, 500, '#cdb9a6')
  write(`${site.url.replace('https://', '')}/github-profile-analyzer`, 558, 20, 700, '#fbf3ea')
  return new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error('The picture could not be made.'))), 'image/png'))
}
