import { useEffect, useRef, useState } from 'react'

export function useDebounced<T>(value: T, ms = 200): T {
  const [v, setV] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return v
}

/** The current time, or null while prerendering and hydrating. */
export function useNow(ms = 1000): number | null {
  const [now, setNow] = useState<number | null>(null)
  useEffect(() => {
    setNow(Date.now())
    const t = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(t)
  }, [ms])
  return now
}

/**
 * Plays a short demo on a first visit. It stops for good at the first click, key or focus,
 * and never starts for people who asked for less motion.
 */
export function useTour(steps: number, ms: number, play: (step: number) => void) {
  const [on, setOn] = useState(false)
  const latest = useRef(play)
  latest.current = play
  useEffect(() => {
    if (!on) return
    let i = 0
    const timer = setInterval(() => {
      if (document.visibilityState === 'hidden') return
      latest.current(i++)
      if (i === steps) setOn(false)
    }, ms)
    const stop = () => setOn(false)
    const events = ['pointerdown', 'keydown', 'focusin'] as const
    events.forEach((e) => window.addEventListener(e, stop, true))
    return () => {
      clearInterval(timer)
      events.forEach((e) => window.removeEventListener(e, stop, true))
    }
  }, [on, steps, ms])
  return { on, start: () => setOn(!matchMedia('(prefers-reduced-motion: reduce)').matches) }
}
