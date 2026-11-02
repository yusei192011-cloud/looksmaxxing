// The three-stage path the product is built around: body first, then looks,
// then how you carry yourself with women. Only Stage 1 is measurable from app
// data today; later stages unlock in order and are coached in person.
export const STAGES = [
  { id: 1, name: '体', items: '筋トレ・食事', goal: '自分を変えられるという自信をつける' },
  { id: 2, name: '見た目', items: '肌・髪・服・生活習慣', goal: '「変わったね」と言われる' },
  { id: 3, name: '関わり方', items: '女性への接し方', goal: '成熟した男としてふるまう' },
]

// ~3 sessions a week for 3 months: long enough to build the habit and see a
// visible change, short enough that a beginner can see the finish line.
export const STAGE1_GOAL_DAYS = 36

function trainingDays(records) {
  return new Set(records.map(r => new Date(r.date).toLocaleDateString())).size
}

export function stageProgress(records) {
  const days = trainingDays(records)
  const cleared = days >= STAGE1_GOAL_DAYS
  return {
    current: cleared ? 2 : 1,
    days,
    goalDays: STAGE1_GOAL_DAYS,
    pct: Math.min(100, Math.round(days / STAGE1_GOAL_DAYS * 100)),
    remaining: Math.max(0, STAGE1_GOAL_DAYS - days),
  }
}
