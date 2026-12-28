import { useEffect, useLayoutEffect, useRef } from 'react'

const ITEM = 40    // px per row
const VISIBLE = 5  // rows shown (the middle one is the value)
const SETTLE_MS = 120

// iOS-style dial. Uses the phone's own scrolling, so a flick keeps spinning and slows
// down by itself (momentum), and scroll-snap lands it exactly on a row. Rows tilt
// away from the middle like a drum.
export default function Wheel({ options, value, onChange, format = v => v, label, unit = '' }) {
  const ref = useRef(null)
  const changeRef = useRef(onChange)
  changeRef.current = onChange
  const index = Math.max(0, options.indexOf(value))
  const lastSent = useRef(value)

  const paint = () => {
    const el = ref.current
    if (!el) return
    const pos = el.scrollTop / ITEM
    const c = Math.round(pos)
    const rows = el.children
    for (let i = Math.max(0, c - 4); i <= Math.min(rows.length - 1, c + 4); i++) {
      const d = i - pos
      const row = rows[i]
      row.style.transform = `rotateX(${-d * 20}deg) scale(${1 - Math.min(2.5, Math.abs(d)) * 0.07})`
      row.style.opacity = String(Math.max(0.15, 1 - Math.abs(d) * 0.3))
      row.classList.toggle('on', i === c)
    }
  }

  // Jump (no animation) to the value when it changes from outside.
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    if (Math.round(el.scrollTop / ITEM) !== index) el.scrollTop = index * ITEM
    lastSent.current = options[index]
    paint()
  }, [index, options.length]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const el = ref.current
    let raf = 0
    let timer = 0
    const onScroll = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(paint)
      // Report once the dial has come to rest.
      clearTimeout(timer)
      timer = setTimeout(() => {
        const i = Math.min(options.length - 1, Math.max(0, Math.round(el.scrollTop / ITEM)))
        if (options[i] !== lastSent.current) {
          lastSent.current = options[i]
          changeRef.current(options[i])
        }
      }, SETTLE_MS)
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => { el.removeEventListener('scroll', onScroll); cancelAnimationFrame(raf); clearTimeout(timer) }
  }, [options]) // eslint-disable-line react-hooks/exhaustive-deps

  const step = (d) => {
    const i = Math.min(options.length - 1, Math.max(0, index + d))
    ref.current?.scrollTo({ top: i * ITEM, behavior: 'smooth' })
  }

  return (
    <div className="v2-wheel-wrap">
      {label && <div className="v2-wheel-label">{label}</div>}
      <div className="v2-wheel-box" style={{ height: ITEM * VISIBLE }}>
        <div className="v2-wheel-band" style={{ top: ITEM * 2, height: ITEM }} aria-hidden="true" />
        <div ref={ref} className="v2-wheel" style={{ paddingBlock: ITEM * 2 }}
          role="spinbutton" tabIndex={0} aria-label={label} aria-valuenow={typeof value === 'number' ? value : undefined}
          aria-valuetext={`${format(value)}${unit}`}
          onKeyDown={e => {
            if (e.key === 'ArrowUp') { e.preventDefault(); step(-1) }
            if (e.key === 'ArrowDown') { e.preventDefault(); step(1) }
          }}>
          {options.map((o, i) => (
            <div key={String(o)} className="v2-wheel-row" style={{ height: ITEM }}
              onClick={() => ref.current?.scrollTo({ top: i * ITEM, behavior: 'smooth' })}>
              {format(o)}{unit && typeof o === 'number' && o > 0 ? <small>{unit}</small> : null}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// Choices for each dial. A value that isn't on the list (e.g. 17.5 kg from an old record)
// is slotted in so it can still be shown and kept.
const range = (from, to, step) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => Math.round((from + i * step) * 100) / 100)
const BASE_WEIGHTS = [0, ...range(1, 19, 1), ...range(20, 300, 2.5)]
const withValue = (list, v) => (typeof v !== 'number' || list.includes(v) ? list : [...list, v].sort((a, b) => a - b))
export const weightOptions = (v) => withValue(BASE_WEIGHTS, v)
export const repOptions = (v) => withValue(range(1, 50, 1), v)
export const setOptions = (v) => withValue(range(1, 10, 1), v)
export const formatWeight = (v) => (v > 0 ? v : '自重')
