import { toLocalDateStr } from '../../lib/formatDate'
import { storageKey } from '../../lib/demo'
import { levelForSets } from '../components/Plate'

const WEEKDAYS = ['月', '火', '水', '木', '金', '土', '日']

// This calendar week (Mon–Sun) with a plate level per day.
export function buildWeek(records, now = new Date()) {
  const monday = new Date(now)
  monday.setHours(0, 0, 0, 0)
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7))
  const setsByDay = {}
  for (const r of records) {
    const key = toLocalDateStr(new Date(r.date))
    setsByDay[key] = (setsByDay[key] || 0) + (r.sets || 1)
  }
  const todayKey = toLocalDateStr(now)
  return WEEKDAYS.map((label, i) => {
    const d = new Date(monday)
    d.setDate(monday.getDate() + i)
    const key = toLocalDateStr(d)
    const sets = setsByDay[key] || 0
    const isToday = key === todayKey
    return { key, label, date: d.getDate(), isToday, level: isToday && !sets ? 'today' : levelForSets(sets), trained: sets > 0 }
  })
}

export function greeting(now = new Date()) {
  const h = now.getHours()
  if (h >= 4 && h < 11) return 'おはよう'
  if (h >= 11 && h < 18) return 'こんにちは'
  return 'こんばんは'
}

// 「1回にかけられる時間」→ number of exercises. Kept on the phone; the last
// choice is the default next time.
export const MINUTE_OPTIONS = [45, 60] // 30 was dropped 12/30: too short to reach arms
const MINUTES_KEY = storageKey('lmx_session_minutes')

export function loadMinutes() {
  try {
    const v = Number(localStorage.getItem(MINUTES_KEY))
    return MINUTE_OPTIONS.includes(v) ? v : 45
  } catch { return 45 }
}
export function saveMinutes(v) {
  try { localStorage.setItem(MINUTES_KEY, String(v)) } catch { /* ignore */ }
}
export function exerciseCountFor(minutes, planCount) {
  if (minutes <= 45) return Math.min(4, planCount)
  return Math.max(5, planCount)
}

// 「いちばん鍛えたい部位」. Kept on the phone like the split.
const FOCUS_KEY = storageKey('lmx_focus')
const FOCUS_IDS = ['auto', 'arms', 'shoulder', 'chest', 'back', 'legs', 'abs']
export function loadFocus() {
  try {
    const v = localStorage.getItem(FOCUS_KEY)
    return FOCUS_IDS.includes(v) ? v : 'auto'
  } catch { return 'auto' }
}
export function saveFocus(v) {
  try { localStorage.setItem(FOCUS_KEY, v) } catch { /* ignore */ }
}

// How the week is split (おまかせ / 全身 / 3分割 / 上半身・下半身 / 1日1部位). Kept on the phone.
const SPLIT_KEY = storageKey('lmx_split')
const SPLIT_IDS = ['auto', 'full', 'ppl', 'upper_lower', 'upper_only', 'lower_only', 'single']
export function loadSplit() {
  try {
    const v = localStorage.getItem(SPLIT_KEY)
    return SPLIT_IDS.includes(v) ? v : 'auto'
  } catch { return 'auto' }
}
export function saveSplit(v) {
  try { localStorage.setItem(SPLIT_KEY, v) } catch { /* ignore */ }
}

export const formatLoad = (ex) => `${ex.weight > 0 ? `${ex.weight}kg` : '自重'} × ${ex.reps}`

// Until the self-shot videos exist, the play button opens a YouTube search.
export function formVideoUrl(exercise) {
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(`${exercise} フォーム 初心者`)}`
}
