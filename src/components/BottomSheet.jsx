import { useBodyScrollLock } from '../lib/useBodyScrollLock'
import { useSheetSwipeClose } from '../lib/useSheetSwipeClose'

// Plain swipe-to-dismiss sheet for secondary content kept off the main screen.
export default function BottomSheet({ open, onClose, children }) {
  useBodyScrollLock(open)
  const sheetRef = useSheetSwipeClose(open, onClose, { zone: 'top' })

  if (!open) return null

  return (
    <div className="dlg-ov open" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="dlg dlg-tall" ref={sheetRef} onClick={(e) => e.stopPropagation()}>
        <div className="dlg-sheet-hdr">
          <button className="picker-x" onClick={onClose} aria-label="Close">✕</button>
        </div>
        {children}
      </div>
    </div>
  )
}
