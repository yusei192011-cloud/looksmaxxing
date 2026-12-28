import { useEffect, useRef, useState } from 'react'

const TRIGGER = 70   // px of (damped) pull that starts a refresh
const MAX = 110

// Pull down at the top of the page to refetch. Ignored while a sheet is open
// (the sheet locks body scroll) or when the page isn't scrolled to the top.
export default function PullToRefresh({ onRefresh }) {
  const [pull, setPull] = useState(0)
  const [spinning, setSpinning] = useState(false)
  const refreshRef = useRef(onRefresh)
  refreshRef.current = onRefresh
  const busy = useRef(false)

  useEffect(() => {
    let startY = null
    let dist = 0
    const onStart = (e) => {
      if (busy.current || e.touches.length !== 1) return
      if (window.scrollY > 0 || document.body.style.overflow === 'hidden') return
      startY = e.touches[0].clientY
      dist = 0
    }
    const onMove = (e) => {
      if (startY === null) return
      const dy = e.touches[0].clientY - startY
      if (dy <= 0 || window.scrollY > 0) { if (dist) setPull(0); startY = null; dist = 0; return }
      dist = Math.min(MAX, dy * 0.5) // resistance: the circle moves half as far as the finger
      setPull(dist)
    }
    const onEnd = async () => {
      if (startY === null) return
      startY = null
      if (dist < TRIGGER) { setPull(0); return }
      busy.current = true
      setSpinning(true)
      setPull(TRIGGER)
      const t0 = Date.now()
      try { await refreshRef.current() } catch { /* the screens show their own errors */ }
      // Keep the spinner up briefly so a fast refresh still reads as "it happened".
      await new Promise(r => setTimeout(r, Math.max(0, 500 - (Date.now() - t0))))
      setSpinning(false)
      setPull(0)
      busy.current = false
    }
    window.addEventListener('touchstart', onStart, { passive: true })
    window.addEventListener('touchmove', onMove, { passive: true })
    window.addEventListener('touchend', onEnd)
    window.addEventListener('touchcancel', onEnd)
    return () => {
      window.removeEventListener('touchstart', onStart)
      window.removeEventListener('touchmove', onMove)
      window.removeEventListener('touchend', onEnd)
      window.removeEventListener('touchcancel', onEnd)
    }
  }, [])

  if (!pull && !spinning) return null
  const progress = Math.min(1, pull / TRIGGER)
  return (
    <div className={`v2-ptr${spinning ? ' spinning' : ''}`} role="status" aria-label={spinning ? '更新中' : undefined}
      style={{
        transform: `translateY(${pull * 0.6}px) scale(${0.6 + progress * 0.4})`,
        opacity: progress,
        transition: startTransition(spinning, pull),
      }}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"
        style={{ transform: spinning ? undefined : `rotate(${progress * 270}deg)` }} aria-hidden="true">
        <path d="M20 12a8 8 0 1 1-2.34-5.66" />
        <path d="M20 4v4h-4" />
      </svg>
    </div>
  )
}

// While the finger moves, follow it exactly; when let go, ease back.
function startTransition(spinning, pull) {
  return spinning || pull === 0 ? 'transform .3s cubic-bezier(.32,.72,0,1), opacity .3s' : 'none'
}
