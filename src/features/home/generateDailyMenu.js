import { GROUP_EX } from '../workout/groups'
import { applyConditionOverrides, listGroupRecovery } from './recovery'
import { sessionsThisWeek } from './weeklyStats'
import { getPlan, nextTarget, orderForExperience, repRange } from './menuPlan'
import { CYCLES, DAY_TYPES, fitsSlot, nextDayType, resolveSplit, slotGroup, withFocus } from './split'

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
export function generateDailyMenu({ records, frequency, lang, rotation = 0, checkinsToday = [], profile = null, exerciseCount = null, split = null, focus = 'auto' }) {
  const plan = getPlan(profile, records)
  const kind = split ? resolveSplit(split, frequency) : 'single'
  if (kind !== 'single') return splitMenu({ kind, records, frequency, lang, checkinsToday, plan, exerciseCount, focus })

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
// `taken` holds exercises other days of the week already use; they are skipped while
// anything else is left, so each day brings different moves (a pulling day's shoulder
// slot gets a raise rather than the press the pushing day had).
function pickForDay(slots, records, lang, plan, count, taken = new Set()) {
  const pools = {}
  const poolFor = (slot) => (pools[slot] ||= orderForExperience(
    exerciseNamesForGroup(slotGroup(slot), records, lang).filter(e => fitsSlot(e, slot)), plan))
  const used = new Set()
  const chosen = []
  for (let progress = true; chosen.length < count && progress;) {
    progress = false
    for (const slot of slots) {
      if (chosen.length >= count) break
      const pool = poolFor(slot)
      const name = pool.find(e => !used.has(e) && !taken.has(e)) ?? pool.find(e => !used.has(e))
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

// Every day of the cycle, always worked out from the first day so a day's moves don't
// depend on where in the week the person is.
function pickCycle(cycle, records, lang, plan, count, slotsFor) {
  const taken = new Set()
  const days = {}
  for (const type of cycle) {
    if (type in days) continue
    const slots = slotsFor(type)
    days[type] = slots.length ? pickForDay(slots, records, lang, plan, count, taken) : []
    days[type].forEach(e => taken.add(e.exercise))
  }
  return days
}

// Full-body / 3-way / upper-lower days. A body part marked sore or painful today is
// dropped from the day; if that was the day's main part, the next day type is used.
function splitMenu({ kind, records, frequency, lang, checkinsToday, plan, exerciseCount, focus }) {
  const blocked = new Set(checkinsToday.filter(c => c.status === 'sore' || c.status === 'pain').map(c => c.group))
  const adjustedForCondition = blocked.size > 0
  const dayLabel = { day: Math.min(sessionsThisWeek(records) + 1, frequency || 1), of: frequency || 1 }
  const cycle = CYCLES[kind]
  const start = nextDayType(cycle, records)
  const count = exerciseCount ?? plan.exercises

  const days = pickCycle(cycle, records, lang, plan, count,
    type => withFocus(DAY_TYPES[type].slots, focus).filter(s => !blocked.has(slotGroup(s))))
  // First look for a day whose main part is fine; if there is none (a full-body week
  // where every day opens with chest), take the next day without the sore parts rather
  // than calling it a rest day.
  const order = cycle.map((_, k) => cycle[(start + k) % cycle.length])
  const mainOk = order.filter(type => !blocked.has(slotGroup(DAY_TYPES[type].slots[0])))
  for (const type of [...mainOk, ...order]) {
    const { label, slots } = DAY_TYPES[type]
    const exercises = days[type]
    if (!exercises.length) continue
    const groups = [...new Set(slots.map(slotGroup))]
    return { targetGroup: groups[0], groups, dayType: type, title: label, dayLabel, exercises, restDay: false, adjustedForCondition }
  }
  return { targetGroup: null, groups: [], dayType: null, title: null, dayLabel, exercises: [], restDay: true, adjustedForCondition }
}

// The next few sessions in order, for 「この先の予定」. Days aren't tied to weekdays, so
// this is an order, not a calendar: session 1 is today's (or the next one if today is done).
// Returns null for 1日1部位, whose order depends on recovery and can't be known ahead.
export function planAhead({ records, frequency, lang, profile = null, exerciseCount = null, split = null, focus = 'auto' }) {
  const kind = resolveSplit(split, frequency)
  if (kind === 'single') return null
  const plan = getPlan(profile, records)
  const cycle = CYCLES[kind]
  const start = nextDayType(cycle, records)
  const count = exerciseCount ?? plan.exercises
  const days = pickCycle(cycle, records, lang, plan, count, type => withFocus(DAY_TYPES[type].slots, focus))
  return cycle.map((_, k) => {
    const type = cycle[(start + k) % cycle.length]
    return { dayType: type, title: DAY_TYPES[type].label, exercises: days[type] }
  })
}
