import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'

// Bottom sheet: backdrop tap / Esc closes, focus moves into it, page doesn't scroll behind.
// `tall`: fixed height (list scrolls inside), so filtering a list doesn't make the sheet jump.
export default function Sheet({ open, title, onClose, children, tall = false }) {
  const ref = useRef(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose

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

  if (!open) return null
  return createPortal(
    <div className="v2-sheet-backdrop" onClick={onClose}>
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
