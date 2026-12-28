import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

const CLOSE_DISTANCE = 110 // px dragged down that closes the sheet
const CLOSE_SPEED = 0.6    // px/ms: a quick flick also closes it
const EXIT_MS = 260        // matches .closing animation in theme.css

// Bottom sheet: backdrop tap / Esc / swipe down closes, focus moves into it, page doesn't scroll behind.
// `tall`: fixed height (list scrolls inside), so filtering a list doesn't make the sheet jump.
export default function Sheet({ open, title, onClose, children, tall = false }) {
  const ref = useRef(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  // Stay mounted for a moment after `open` turns false so the sheet can slide away.
  const [shown, setShown] = useState(open)
  const [closing, setClosing] = useState(false)
  if (open && !shown) setShown(true)
  if (open && closing) setClosing(false)
  if (!open && shown && !closing) setClosing(true)
  useEffect(() => {
    if (!closing) return
    const t = setTimeout(() => { setShown(false); setClosing(false) }, EXIT_MS)
    return () => clearTimeout(t)
  }, [closing])

  useEffect(() => {
    if (!open) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const prevFocus = document.activeElement
    ref.current?.focus()
    const onKey = (e) => { if (e.key === 'Escape') closeRef.current() }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
      prevFocus?.focus?.()
    }
  }, [open])

  // Swipe down to close. Only starts when the list under the finger is scrolled to the top,
  // so scrolling a long list still works.
  useEffect(() => {
    const sheet = ref.current
    if (!open || !sheet) return
    // Reopened before a swipe-close finished: put the sheet back on screen.
    sheet.style.transform = ''
    delete sheet.dataset.swiped
    let drag = null

    const scrollerOf = (el) => el.closest('.v2-sheet-scroll') || sheet
    const onStart = (e) => {
      if (e.touches.length !== 1) return
      // dials and sliders keep their own drag
      if (e.target.closest('.v2-wheel, input[type="range"], textarea')) return
      drag = { y: e.touches[0].clientY, t: Date.now(), dy: 0, scroller: scrollerOf(e.target), active: false }
    }
    const onMove = (e) => {
      if (!drag) return
      const dy = e.touches[0].clientY - drag.y
      if (!drag.active) {
        if (dy <= 4) { if (dy < -4) drag = null; return }
        if (drag.scroller.scrollTop > 0) { drag = null; return }
        drag.active = true
        sheet.style.transition = 'none'
      }
      e.preventDefault()
      drag.dy = Math.max(0, dy)
      sheet.style.transform = `translateY(${drag.dy}px)`
    }
    const onEnd = () => {
      if (!drag?.active) { drag = null; return }
      const speed = drag.dy / Math.max(1, Date.now() - drag.t)
      const close = drag.dy > CLOSE_DISTANCE || (speed > CLOSE_SPEED && drag.dy > 30)
      sheet.style.transition = 'transform .2s ease-out'
      if (close) {
        sheet.style.transform = 'translateY(100%)'
        sheet.dataset.swiped = '1' // already off screen: skip the exit animation
        setTimeout(() => closeRef.current(), 180)
      } else {
        sheet.style.transform = ''
      }
      drag = null
    }

    sheet.addEventListener('touchstart', onStart, { passive: true })
    sheet.addEventListener('touchmove', onMove, { passive: false })
    sheet.addEventListener('touchend', onEnd)
    sheet.addEventListener('touchcancel', onEnd)
    return () => {
      sheet.removeEventListener('touchstart', onStart)
      sheet.removeEventListener('touchmove', onMove)
      sheet.removeEventListener('touchend', onEnd)
      sheet.removeEventListener('touchcancel', onEnd)
    }
  }, [open])

  if (!shown) return null
  return createPortal(
    <div className={`v2-sheet-backdrop${closing ? ' closing' : ''}`} onClick={closing ? undefined : onClose}>
      <div className={`v2-sheet${tall ? ' v2-sheet-tall' : ''}`} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}
        onClick={e => e.stopPropagation()}>
        <div className="v2-sheet-grip" aria-hidden="true" />
        {title && <h2 className="v2-sheet-title">{title}</h2>}
        {children}
      </div>
    </div>,
    document.body,
  )
}
