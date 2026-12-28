import { useSyncExternalStore } from 'react'
import { storageKey } from '../../lib/demo'

// The weekly/calendar mark, in the motif chosen in Settings (saved on this
// phone): plate (default), dumbbell or flame. Levels: none, light, mid,
// heavy, today (not trained yet).
export const MOTIFS = [
  { id: 'plate', label: 'プレート' },
  { id: 'dumbbell', label: 'ダンベル' },
  { id: 'flame', label: '炎' },
]
const KEY = storageKey('lmx_motif')
const listeners = new Set()
let current = (() => {
  try { return MOTIFS.some(m => m.id === localStorage.getItem(KEY)) ? localStorage.getItem(KEY) : 'plate' } catch { return 'plate' }
})()

export function setMotif(id) {
  current = id
  try { localStorage.setItem(KEY, id) } catch { /* ignore */ }
  listeners.forEach(fn => fn())
}
export function useMotif() {
  return useSyncExternalStore(fn => { listeners.add(fn); return () => listeners.delete(fn) }, () => current)
}

const FILL = { none: '#FFFFFF', light: '#D6D6D2', mid: '#8E8E8A', heavy: '#141414', today: '#FFFFFF' }

export default function Plate({ level, size = 36, motif: forced }) {
  const chosen = useMotif()
  const motif = forced || chosen
  const fill = FILL[level]
  const none = level === 'none'
  const today = level === 'today'

  if (motif === 'dumbbell') {
    const stroke = none ? '#C8C8C4' : today ? '#141414' : fill
    return (
      <svg width={size} height={size} viewBox="0 0 36 36" aria-hidden="true">
        <rect x="9.5" y="15.5" width="17" height="5" fill={none ? '#C8C8C4' : today ? '#141414' : fill} />
        {[4, 22].map(x => (
          <rect key={x} x={x} y="6" width="10" height="24" rx="4" fill={fill} stroke={stroke}
            strokeWidth={today ? 2 : 1.5} strokeDasharray={none ? '2 2' : undefined} />
        ))}
      </svg>
    )
  }

  if (motif === 'flame') {
    // Rest days keep a small ember (火種) so the streak never looks "dead".
    const stroke = none ? '#B5B5B0' : today ? '#141414' : fill
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 2C13 6 18 8 18 14a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-4-1-6 1-9z" fill={fill} stroke={stroke}
          strokeWidth="1.4" strokeDasharray={none ? '2 2' : undefined} strokeLinejoin="round" />
        {(none || today) && <circle cx="12" cy="16.5" r="2" fill={none ? '#D9822B' : '#141414'} />}
      </svg>
    )
  }

  const hole = Math.round(size * 0.22)
  return (
    <div className={`v2-plate v2-plate-${level}`} style={{ width: size, height: size }} aria-hidden="true">
      {!none && <div style={{ width: hole, height: hole }} />}
    </div>
  )
}

// Sets done on a day → mark level.
export function levelForSets(sets) {
  if (!sets) return 'none'
  if (sets < 6) return 'light'
  if (sets < 12) return 'mid'
  return 'heavy'
}
