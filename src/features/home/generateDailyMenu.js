import { GROUP_EX } from '../workout/groups'
import { applyConditionOverrides, listGroupRecovery } from './recovery'
import { sessionsThisWeek } from './weeklyStats'
import { getPlan, nextTarget, orderForExperience, repRange } from './menuPlan'
import { CYCLES, DAY_TYPES, fitsSlot, nextDayType, resolveSplit, slotGroup } from './split'

function exerciseNamesForGroup(group, records, lang) {
  const key = (lang === 'ja' || lang === 'ko' || lang === 'zh') ? 'ja' : 'en'
  const base = GROUP_EX[group]?.[key] || []
  const past = [...new Set(records.filter(r => (r.group || 'other') === group).map(r => r.exercise))]
  return [...new Set([...base, ...past])]
}

// Pure and swappable: a future AI-backed generator can return the exact
// same shape and nothing else in the app needs to change.
// exerciseCount (optional) comes from 「1回にかけられる時間」 and overrides the
// experience-based default number of exercises.
// split (optional): 'auto' | 'full' | 'ppl' | 'upper_lower' | 'single'. Without it the
// old one-body-part-a-day behaviour is kept (the old UI still calls this).
export function generateDailyMenu({ records, frequency, lang, rotation = 0, checkinsToday = [], profile = null, exerciseCount = null, split = null }) {
  const plan = getPlan(profile, records)
  const kind = split ? resolveSplit(split, frequency) : 'single'
  if (kind !== 'single') return splitMenu({ kind, records, frequency, lang, checkinsToday, plan, exerciseCount })

  const ranked = applyConditionOverrides(listGroupRecovery(records), checkinsToday)
  // sore/pain both mean "skip this group today" — pain is filtered explicitly
  // (not just deprioritized via hours=0) so it can never be picked even if
  // every other group also just got trained.
  const candidates = ranked.filter(r => r.conditionStatus !== 'sore' && r.conditionStatus !== 'pain')
  const adjustedForCondition = checkinsToday.some(c => c.status === 'sore' || c.status === 'pain')

  if (candidates.length === 0) {
    return {
      targetGroup: null,
      dayLabel: { day: Math.min(sessionsThisWeek(records) + 1, frequency || 1), of: frequency || 1 },
      exercises: [],
      restDay: true,
      adjustedForCondition,
    }
  }

  const targetGroup = candidates[rotation % candidates.length].group

  const names = orderForExperience(exerciseNamesForGroup(targetGroup, records, lang), plan)
  const offset = names.length ? rotation % names.length : 0
  const rotated = [...names.slice(offset), ...names.slice(0, offset)]
  const chosen = rotated.slice(0, exerciseCount ?? plan.exercises)

  const exercises = chosen.map(exercise => {
    const target = nextTarget({ exercise, group: targetGroup, records, plan })
    return { exercise, group: targetGroup, ...target, ...repRange(target, plan) }
  })

  return {
    targetGroup,
    groups: [targetGroup],
    title: null,
    dayLabel: { day: Math.min(sessionsThisWeek(records) + 1, frequency || 1), of: frequency || 1 },
    exercises,
    restDay: false,
    adjustedForCondition,
  }
}

// Picks the day's exercises: go round the slots, one exercise each, until the count is
// reached or every pool is used up, so the day's main body part gets the most work.
function pickForDay(slots, records, lang, plan, count) {
  const pools = {}
  const poolFor = (slot) => (pools[slot] ||= orderForExperience(
    exerciseNamesForGroup(slotGroup(slot), records, lang).filter(e => fitsSlot(e, slot)), plan))
  const used = new Set()
  const chosen = []
  for (let progress = true; chosen.length < count && progress;) {
    progress = false
    for (const slot of slots) {
      if (chosen.length >= count) break
      const name = poolFor(slot).find(e => !used.has(e))
      if (!name) continue
      used.add(name)
      chosen.push({ exercise: name, group: slotGroup(slot) })
      progress = true
    }
  }
  return chosen.map(({ exercise, group }) => {
    const target = nextTarget({ exercise, group, records, plan })
    return { exercise, group, ...target, ...repRange(target, plan) }
  })
}

// Full-body / 3-way / upper-lower days. A body part marked sore or painful today is
// dropped from the day; if that was the day's main part, the next day type is used.
function splitMenu({ kind, records, frequency, lang, checkinsToday, plan, exerciseCount }) {
  const blocked = new Set(checkinsToday.filter(c => c.status === 'sore' || c.status === 'pain').map(c => c.group))
  const adjustedForCondition = blocked.size > 0
  const dayLabel = { day: Math.min(sessionsThisWeek(records) + 1, frequency || 1), of: frequency || 1 }
  const cycle = CYCLES[kind]
  const start = nextDayType(cycle, records)
  const count = exerciseCount ?? plan.exercises

  for (let k = 0; k < cycle.length; k++) {
    const type = cycle[(start + k) % cycle.length]
    const { label, slots } = DAY_TYPES[type]
    if (blocked.has(slotGroup(slots[0])) && cycle.length > 1) continue
    const open = slots.filter(s => !blocked.has(slotGroup(s)))
    if (!open.length) continue
    const exercises = pickForDay(open, records, lang, plan, count)
    if (!exercises.length) continue
    const groups = [...new Set(slots.map(slotGroup))]
    return { targetGroup: groups[0], groups, dayType: type, title: label, dayLabel, exercises, restDay: false, adjustedForCondition }
  }
  return { targetGroup: null, groups: [], dayType: null, title: null, dayLabel, exercises: [], restDay: true, adjustedForCondition }
}

// The next few sessions in order, for 「この先の予定」. Days aren't tied to weekdays, so
// this is an order, not a calendar: session 1 is today's (or the next one if today is done).
// Returns null for 1日1部位, whose order depends on recovery and can't be known ahead.
export function planAhead({ records, frequency, lang, profile = null, exerciseCount = null, split = null }) {
  const kind = resolveSplit(split, frequency)
  if (kind === 'single') return null
  const plan = getPlan(profile, records)
  const cycle = CYCLES[kind]
  const start = nextDayType(cycle, records)
  const count = exerciseCount ?? plan.exercises
  return cycle.map((_, k) => {
    const type = cycle[(start + k) % cycle.length]
    return { dayType: type, title: DAY_TYPES[type].label, exercises: pickForDay(DAY_TYPES[type].slots, records, lang, plan, count) }
  })
}
