const units: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 31_557_600],
  ['month', 2_629_800],
  ['day', 86_400],
  ['hour', 3600],
  ['minute', 60],
  ['second', 1],
]

/** "in 3 hours", "2 days ago" */
export function relative(ms: number, now: number): string {
  const s = (ms - now) / 1000
  const [unit, size] = units.find(([, n]) => Math.abs(s) >= n) ?? units[units.length - 1]
  return new Intl.RelativeTimeFormat('en', { numeric: 'auto' }).format(Math.trunc(s / size), unit)
}
