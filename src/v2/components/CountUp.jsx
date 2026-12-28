import { useEffect, useRef, useState } from 'react'

const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// A number that counts up to `value` (from `from`, or from the last value shown).
// Numbers growing in front of you read as progress, not just a figure.
export default function CountUp({ value, from, decimals = 0, ms = 700 }) {
  const [shown, setShown] = useState(from ?? value)
  const last = useRef(from ?? value)

  useEffect(() => {
    const start = last.current
    if (typeof value !== 'number' || start === value || reduced()) { setShown(value); last.current = value; return }
    let raf
    const t0 = performance.now()
    const tick = (now) => {
      const p = Math.min(1, (now - t0) / ms)
      const eased = 1 - Math.pow(1 - p, 3)
      setShown(start + (value - start) * eased)
      if (p < 1) raf = requestAnimationFrame(tick)
      else last.current = value
    }
    raf = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(raf); last.current = value }
  }, [value, ms])

  if (typeof shown !== 'number') return shown ?? null
  const f = 10 ** decimals
  return Math.round(shown * f) / f
}
