import { toLocalDateStr } from '../../lib/formatDate'
import { GROUPS } from '../../features/workout/groups'
import { levelForSets } from '../components/Plate'

export const GROUP_JA = Object.fromEntries(GROUPS.map(g => [g.id, g.name.ja]))
export const WEEKDAYS = ['月', '火', '水', '木', '金', '土', '日']
const WEEKDAY_SUN0 = ['日', '月', '火', '水', '木', '金', '土']

// records → { 'YYYY-MM-DD': [rows oldest first] }
export function byDay(records) {
  const days = {}
  for (const r of records) {
    const key = toLocalDateStr(new Date(r.date))
    ;(days[key] ||= []).push(r)
  }
  for (const k in days) days[k].sort((a, b) => new Date(a.date) - new Date(b.date))
  return days
}

export const setsOf = (rows = []) => rows.reduce((n, r) => n + (r.sets || 1), 0)

// Monday-first month grid: null for the blanks before day 1.
export function monthGrid(year, month, days) {
  const first = new Date(year, month, 1)
  const offset = (first.getDay() + 6) % 7
  const count = new Date(year, month + 1, 0).getDate()
  const cells = Array.from({ length: offset }, () => null)
  for (let d = 1; d <= count; d++) {
    const key = toLocalDateStr(new Date(year, month, d))
    cells.push({ key, date: d, level: levelForSets(setsOf(days[key])) })
  }
  return cells
}

export function dayLabel(key) {
  const [y, m, d] = key.split('-').map(Number)
  const wd = WEEKDAY_SUN0[new Date(y, m - 1, d).getDay()]
  return `${m}月${d}日（${wd}）`
}

export const groupsOf = (rows) => [...new Set(rows.map(r => r.group).filter(g => g && g !== 'other'))].map(g => GROUP_JA[g]).join('・')

// The three numbers under the calendar, for the shown month.
export function monthStats(year, month, days, now = new Date()) {
  const prefix = `${year}-${String(month + 1).padStart(2, '0')}-`
  const keys = Object.keys(days).filter(k => k.startsWith(prefix)).sort()
  const isCurrent = year === now.getFullYear() && month === now.getMonth()
  const daysSoFar = isCurrent ? now.getDate() : new Date(year, month + 1, 0).getDate()
  const weeks = Math.max(1, daysSoFar / 7)

  // Biggest weight gain within the month (first vs last day it was done).
  let best = null
  const byEx = {}
  for (const k of keys) for (const r of days[k]) {
    if (r.weight <= 0) continue
    const e = (byEx[r.exercise] ||= { first: null, last: null })
    const top = Math.max(...days[k].filter(x => x.exercise === r.exercise).map(x => x.weight))
    if (e.first === null) e.first = top
    e.last = top
  }
  for (const [name, e] of Object.entries(byEx)) {
    const gain = e.last - e.first
    if (gain > 0 && (!best || gain > best.gain)) best = { name, gain }
  }
  return { sessions: keys.length, perWeek: Math.round((keys.length / weeks) * 10) / 10, best }
}

// One point per day: the heaviest weight (or most reps for bodyweight moves).
export function exerciseSeries(records, exercise) {
  const days = byDay(records.filter(r => r.exercise === exercise))
  const bodyweight = Object.values(days).flat().every(r => r.weight === 0)
  return {
    bodyweight,
    points: Object.keys(days).sort().map(k => ({
      key: k,
      value: bodyweight ? Math.max(...days[k].map(r => r.reps)) : Math.max(...days[k].map(r => r.weight)),
    })),
  }
}

// Exercises by how often they were done, most first.
export function exercisesByUse(records) {
  const counts = {}
  for (const r of records) counts[r.exercise] = (counts[r.exercise] || 0) + 1
  return Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([name]) => name)
}

export const shortDate = (key) => { const [, m, d] = key.split('-').map(Number); return `${m}/${d}` }
