import { toLocalDateStr } from '../../lib/formatDate'

// How the week is split (アプリ機能.md 12/28). Research: with the same weekly volume,
// frequency barely matters (Schoenfeld et al. 2019), so the split is chosen so every
// body part comes round often enough for the number of days the person goes.
//
// 'auto' picks from the weekly frequency; the rest can be chosen in Settings.
export const SPLITS = [
  { id: 'auto', label: 'おまかせ', desc: '週の回数に合わせて決めます' },
  { id: 'full', label: '全身', desc: '毎回、胸・背中・脚・肩を少しずつ' },
  { id: 'ppl', label: '3分割', desc: '胸・肩 → 背中・腕 → 脚 の順に' },
  { id: 'upper_lower', label: '上半身・下半身', desc: '上半身と下半身を交互に' },
  { id: 'upper_only', label: '上半身だけ', desc: '胸・肩と背中・腕を交互に', note: '脚もたまに鍛えると、体全体のバランスがよくなります' },
  { id: 'lower_only', label: '下半身だけ', desc: '毎回、脚とお腹', note: '上半身もたまに鍛えると、体全体のバランスがよくなります' },
  { id: 'single', label: '1日1部位', desc: '一番休めている部位を1つ追い込む' },
]

export function resolveSplit(split, frequency) {
  if (split && split !== 'auto') return split
  const f = frequency || 2
  if (f <= 2) return 'full'
  if (f === 3) return 'ppl'
  if (f === 4) return 'upper_lower'
  return 'ppl' // 5–6: twice round the 3-way split
}

// Slots are filled in order, one exercise each, until the session's exercise count is
// reached, so the main body part of the day gets the most work. 'biceps'/'triceps' are
// halves of 'arms' so pushing and pulling days each get the right arm moves.
// Shoulders and arms get extra slots (12/30): they are what most customers want to grow
// and where change shows first. At 4 exercises a 3-day week gives chest/back/legs/
// shoulders 6 sets each, arms 9 and abs 3.
export const DAY_TYPES = {
  full:  { label: '全身の日',     slots: ['chest', 'back', 'legs', 'shoulder', 'arms', 'abs'] },
  push:  { label: '胸・肩の日',   slots: ['chest', 'chest', 'shoulder', 'triceps', 'shoulder', 'triceps'] },
  pull:  { label: '背中・腕の日', slots: ['back', 'back', 'shoulder', 'biceps', 'biceps', 'back'] },
  legs:  { label: '脚の日',       slots: ['legs', 'legs', 'abs', 'arms', 'legs', 'abs'] },
  upper: { label: '上半身の日',   slots: ['chest', 'back', 'shoulder', 'biceps', 'triceps', 'shoulder'] },
  lower: { label: '下半身の日',   slots: ['legs', 'legs', 'abs', 'legs', 'abs', 'legs'] },
}

export const CYCLES = {
  full: ['full'],
  ppl: ['push', 'pull', 'legs'],
  upper_lower: ['upper', 'lower'],
  upper_only: ['push', 'pull'],
  lower_only: ['lower'],
}

const TRICEPS = /トライセップ|フレンチ|スカル|プッシュダウン|キックバック|ナロー|ディップ|tricep|french|skull|pushdown|kickback/i

export function slotGroup(slot) {
  return slot === 'biceps' || slot === 'triceps' ? 'arms' : slot
}

export function fitsSlot(exercise, slot) {
  if (slot === 'triceps') return TRICEPS.test(exercise)
  if (slot === 'biceps') return !TRICEPS.test(exercise)
  return true
}

// The day after the last one trained (before today), so a skipped day only delays the
// cycle instead of breaking it. Today stays the same type after training, so
// 「もう一回はじめる」 repeats today's menu.
export function nextDayType(cycle, records, now = new Date()) {
  if (cycle.length === 1) return 0
  const todayKey = toLocalDateStr(now)
  let lastKey = null
  for (const r of records) { // newest first
    const k = toLocalDateStr(new Date(r.date))
    if (k < todayKey) { lastKey = k; break }
  }
  if (!lastKey) return 0
  const trained = new Set()
  for (const r of records) {
    if (toLocalDateStr(new Date(r.date)) !== lastKey) continue
    const g = r.group || 'other'
    trained.add(g === 'arms' ? (TRICEPS.test(r.exercise) ? 'triceps' : 'biceps') : g)
  }
  // Which day type did that day look like most? Then go to the one after it.
  let best = -1
  let bestScore = 0
  cycle.forEach((type, i) => {
    const score = new Set(DAY_TYPES[type].slots.filter(s => trained.has(s))).size
    if (score > bestScore) { best = i; bestScore = score }
  })
  return best === -1 ? 0 : (best + 1) % cycle.length
}
