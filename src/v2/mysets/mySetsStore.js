import { useSyncExternalStore } from 'react'
import { storageKey } from '../../lib/demo'

// マイセット: menus the user builds, with their own weight / reps / sets.
// Kept on this phone for now (not moved by the 引継ぎコード yet — see アプリ機能.md).
// Shape: [{ id, name, items: [{ exercise, group, weight, reps, sets }] }]
const SETS_KEY = storageKey('lmx_mysets')
// Which menu Home shows: 'auto' (おまかせ) or a set id.
const SOURCE_KEY = storageKey('lmx_menu_source')

const read = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback } catch { return fallback }
}
let state = { sets: read(SETS_KEY, []), source: read(SOURCE_KEY, 'auto') }
const listeners = new Set()
const emit = () => listeners.forEach(l => l())
const write = (next) => {
  state = next
  try {
    localStorage.setItem(SETS_KEY, JSON.stringify(state.sets))
    localStorage.setItem(SOURCE_KEY, JSON.stringify(state.source))
  } catch { /* storage full or blocked: keep in memory */ }
  emit()
}

const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l) }
export function useMySets() {
  const s = useSyncExternalStore(subscribe, () => state)
  // A deleted set can't stay selected.
  const source = s.source === 'auto' || s.sets.some(x => x.id === s.source) ? s.source : 'auto'
  return { sets: s.sets, source, selected: s.sets.find(x => x.id === source) ?? null }
}

export function saveMySet(set) {
  const exists = state.sets.some(x => x.id === set.id)
  write({ ...state, sets: exists ? state.sets.map(x => (x.id === set.id ? set : x)) : [...state.sets, set] })
}
export function deleteMySet(id) {
  write({ sets: state.sets.filter(x => x.id !== id), source: state.source === id ? 'auto' : state.source })
}
export function chooseSource(source) {
  write({ ...state, source })
}
export const newSetId = () => `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

// Session queue items, same shape as the generated menu. The user's own numbers are the target.
export function setToQueue(set) {
  return set.items.map(it => ({
    exercise: it.exercise, group: it.group, weight: it.weight, reps: it.reps, sets: it.sets,
    repLow: it.reps, repHigh: it.reps, reason: 'custom',
  }))
}
