// Rough daily targets from body weight and goal. Deliberately simple (no age,
// sex or activity input yet) and always shown as a guide, not a prescription.
const KCAL_PER_KG = 33 // maintenance for an active young man, as a rule of thumb

const GOAL_ADJUST = {
  bulk:        { kcal: +300, proteinPerKg: 2.0, menu: 'gain' },
  lean_muscle: { kcal: 0,    proteinPerKg: 2.0, menu: 'gain' },
  lose_weight: { kcal: -400, proteinPerKg: 2.0, menu: 'cut' },
  health:      { kcal: 0,    proteinPerKg: 1.6, menu: 'cut' },
}

const round10 = (n) => Math.round(n / 10) * 10

export function dailyTargets(weightKg, goal) {
  const adj = GOAL_ADJUST[goal] || GOAL_ADJUST.lean_muscle
  const kcal = round10(weightKg * KCAL_PER_KG + adj.kcal)
  const protein = Math.round(weightKg * adj.proteinPerKg)
  const fat = Math.round(kcal * 0.25 / 9)
  const carbs = Math.round((kcal - protein * 4 - fat * 9) / 4)
  return { kcal, protein, fat, carbs, menu: adj.menu }
}

// Example days built from what a busy student can actually get: convenience
// store, the campus cafeteria, and one easy home-cooked meal.
export const SAMPLE_MEALS = {
  gain: [
    { id: 'g1', time: '朝', where: 'コンビニ', title: 'おにぎり2個・ゆで卵2個・牛乳', kcal: 650, protein: 30 },
    { id: 'g2', time: '昼', where: '学食', title: '定食（ご飯大盛り）＋サラダチキン', kcal: 950, protein: 50 },
    { id: 'g3', time: '間食', where: 'ジム前後', title: 'プロテイン・バナナ', kcal: 230, protein: 22 },
    { id: 'g4', time: '夜', where: '自炊', title: '鶏むね肉のソテー・ご飯・味噌汁', kcal: 750, protein: 45 },
  ],
  cut: [
    { id: 'c1', time: '朝', where: 'コンビニ', title: 'ギリシャヨーグルト・ゆで卵2個・バナナ', kcal: 350, protein: 25 },
    { id: 'c2', time: '昼', where: '学食', title: '定食（ご飯小盛り）＋サラダ', kcal: 650, protein: 35 },
    { id: 'c3', time: '間食', where: 'ジム前後', title: 'プロテイン', kcal: 120, protein: 20 },
    { id: 'c4', time: '夜', where: '自炊', title: '鶏むね肉・野菜スープ・ご飯少なめ', kcal: 600, protein: 45 },
  ],
}

export const COACH_MEAL_TIP = 'まずはたんぱく質の量だけ意識しよう。カロリー計算を完璧にやるより、毎日続けられることが大事。'
