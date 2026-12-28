import { useEffect, useLayoutEffect, useRef } from 'react'
import { playClick, unlockAudio } from '../../lib/audio'

const ITEM = 40 // px per row

// iOS-style dial with its own physics (12/28):
// - drag: the rows follow the finger 1:1 (past the ends it pulls back like rubber)
// - flick: it keeps spinning at the finger's speed and slows down smoothly
//   (exponential decay, like iOS scrolling), then settles exactly on a row
// - every row that passes the middle clicks (sound + a light tap on iPhones that support it)
// rows: how many are visible (odd). 5 in sheets, 3 inline in the session card.
export default function Wheel({ options, value, onChange, format = v => v, label, unit = '', rows = 5 }) {
  const boxRef = useRef(null)
  const listRef = useRef(null)
  const st = useRef({ offset: 0, raf: 0, drag: null, lastRow: -1, lastClick: 0, sent: value })
  const changeRef = useRef(onChange)
  changeRef.current = onChange
  const optsRef = useRef(options)
  optsRef.current = options
  const index = Math.max(0, options.indexOf(value))
  const half = Math.floor(rows / 2)
  const max = () => (optsRef.current.length - 1) * ITEM

  // Draw: move the column and tilt rows near the middle like a drum.
  const paint = () => {
    const s = st.current
    const list = listRef.current
    if (!list) return
    list.style.transform = `translateY(${half * ITEM - s.offset}px)`
    const pos = s.offset / ITEM
    const c = Math.round(pos)
    const kids = list.children
    for (let i = Math.max(0, c - half - 2); i <= Math.min(kids.length - 1, c + half + 2); i++) {
      const d = i - pos
      kids[i].style.transform = `rotateX(${-d * (60 / rows) * 1.6}deg) scale(${1 - Math.min(2.5, Math.abs(d)) * 0.06})`
      kids[i].style.opacity = String(Math.max(0.12, 1 - Math.abs(d) * (rows <= 3 ? 0.45 : 0.3)))
      kids[i].classList.toggle('on', i === c)
    }
    // A click each time a new row reaches the middle (not more than ~40 a second).
    const row = Math.min(optsRef.current.length - 1, Math.max(0, c))
    if (row !== s.lastRow) {
      if (s.lastRow !== -1) tick(s)
      s.lastRow = row
    }
  }

  const settle = () => {
    const s = st.current
    const i = Math.round(s.offset / ITEM)
    const v = optsRef.current[i]
    if (v !== s.sent) { s.sent = v; changeRef.current(v) }
  }

  // Glide to `target` with an exponential ease-out; `tau` (ms) sets how long the glide lasts.
  const glide = (target, tau) => {
    const s = st.current
    cancelAnimationFrame(s.raf)
    const from = s.offset
    const dist = target - from
    const t0 = performance.now()
    const step = (now) => {
      const t = now - t0
      const k = 1 - Math.exp(-t / tau)
      s.offset = from + dist * k
      if (Math.abs(target - s.offset) < 0.4 || t > tau * 8) {
        s.offset = target
        s.raf = 0
        paint()
        settle()
        return
      }
      paint()
      s.raf = requestAnimationFrame(step)
    }
    s.raf = requestAnimationFrame(step)
  }

  const snapTo = (i, tau = 140) => glide(Math.min(max(), Math.max(0, i)) * ITEM, tau)

  // Outside value change (or first show): jump without animation.
  useLayoutEffect(() => {
    const s = st.current
    if (s.drag || s.raf) {
      if (Math.round(s.offset / ITEM) === index) return
    }
    cancelAnimationFrame(s.raf)
    s.raf = 0
    s.offset = index * ITEM
    s.lastRow = index
    s.sent = options[index]
    paint()
  }, [index, options.length]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const box = boxRef.current
    const s = st.current

    const onDown = (e) => {
      unlockAudio()
      // A touch while it's still spinning means "stop here", not "pick the row I touched".
      const wasSpinning = s.raf !== 0
      cancelAnimationFrame(s.raf)
      s.raf = 0
      box.setPointerCapture?.(e.pointerId)
      s.drag = { y: e.clientY, start: s.offset, samples: [{ t: performance.now(), o: s.offset }], moved: false, target: e.target, wasSpinning }
    }
    const onMove = (e) => {
      const d = s.drag
      if (!d) return
      const dy = e.clientY - d.y
      if (Math.abs(dy) > 6) d.moved = true
      let o = d.start - dy
      // Rubber band past either end.
      if (o < 0) o = o / 3
      else if (o > max()) o = max() + (o - max()) / 3
      s.offset = o
      const now = performance.now()
      d.samples.push({ t: now, o })
      while (d.samples.length > 2 && now - d.samples[0].t > 100) d.samples.shift()
      paint()
    }
    const onUp = () => {
      const d = s.drag
      if (!d) return
      s.drag = null
      const nearest = () => snapTo(Math.round(s.offset / ITEM))
      if (!d.moved) {
        if (d.wasSpinning) { nearest(); return }
        // Tap on a still dial: go to the row that was tapped.
        const row = d.target.closest?.('.v2-wheel-row')
        if (row) snapTo(Number(row.dataset.i))
        else nearest()
        return
      }
      // Speed over the last moments of the drag. If the finger rested before lifting,
      // there is no flick at all (12/28: small lifts were sending it spinning).
      const now = performance.now()
      const recent = d.samples.filter(p => now - p.t <= 80)
      const a = recent[0]
      const b = recent[recent.length - 1]
      const v = recent.length >= 2 && b.t > a.t ? (b.o - a.o) / (b.t - a.t) : 0 // px per ms
      const FLICK = 0.6 // below this it's a placement, not a flick
      if (Math.abs(v) < FLICK) { nearest(); return }
      // Only the speed above the threshold carries on, so a light flick moves a few rows
      // and a hard one spins far. Decay time 220 ms: it stops sooner than page scrolling.
      const TAU = 220
      const projected = s.offset + Math.sign(v) * (Math.abs(v) - FLICK * 0.7) * TAU
      const target = Math.min(max(), Math.max(0, Math.round(projected / ITEM) * ITEM))
      glide(target, 260)
    }
    const onWheel = (e) => {
      e.preventDefault()
      const i = Math.round(s.offset / ITEM) + Math.sign(e.deltaY)
      snapTo(i, 90)
    }

    box.addEventListener('pointerdown', onDown)
    box.addEventListener('pointermove', onMove)
    box.addEventListener('pointerup', onUp)
    box.addEventListener('pointercancel', onUp)
    box.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      box.removeEventListener('pointerdown', onDown)
      box.removeEventListener('pointermove', onMove)
      box.removeEventListener('pointerup', onUp)
      box.removeEventListener('pointercancel', onUp)
      box.removeEventListener('wheel', onWheel)
      cancelAnimationFrame(s.raf)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="v2-wheel-wrap">
      {label && <div className="v2-wheel-label">{label}</div>}
      <div ref={boxRef} className={`v2-wheel${rows <= 3 ? ' v2-wheel-short' : ''}`} style={{ height: ITEM * rows }}
        role="spinbutton" tabIndex={0} aria-label={label}
        aria-valuenow={typeof value === 'number' ? value : undefined} aria-valuetext={`${format(value)}${typeof value === 'number' && value > 0 ? unit : ''}`}
        onKeyDown={e => {
          if (e.key === 'ArrowUp') { e.preventDefault(); snapTo(index - 1) }
          if (e.key === 'ArrowDown') { e.preventDefault(); snapTo(index + 1) }
        }}>
        <div className="v2-wheel-band" style={{ top: half * ITEM, height: ITEM }} aria-hidden="true" />
        <div ref={listRef} className="v2-wheel-list">
          {options.map((o, i) => (
            <div key={String(o)} data-i={i} className="v2-wheel-row" style={{ height: ITEM }}>
              {format(o)}{unit && typeof o === 'number' && o > 0 ? <small>{unit}</small> : null}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// Click + light haptic. iPhones (iOS 18+) give a tap when a switch-style checkbox toggles,
// which is the only haptic a web page can trigger there; elsewhere navigator.vibrate is used.
let hapticLabel = null
function haptic() {
  try {
    if (navigator.vibrate) { navigator.vibrate(4); return }
    if (!hapticLabel) {
      hapticLabel = document.createElement('label')
      hapticLabel.setAttribute('aria-hidden', 'true')
      hapticLabel.style.cssText = 'position:fixed;left:-9999px;width:1px;height:1px;overflow:hidden'
      const input = document.createElement('input')
      input.type = 'checkbox'
      input.setAttribute('switch', '')
      input.tabIndex = -1
      hapticLabel.appendChild(input)
      document.body.appendChild(hapticLabel)
    }
    hapticLabel.click()
  } catch { /* no haptics */ }
}
function tick(s) {
  const now = performance.now()
  if (now - s.lastClick < 25) return
  s.lastClick = now
  playClick()
  haptic()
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
