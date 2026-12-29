// 筋トレ中の状態. No fixed set count: each tap of 「このセットを記録」 adds one
// set to the current exercise; the user moves on when they want, and can go
// back to any exercise (e.g. one put off because the machine was taken).
// savedCount[i] = how many of exercise i's sets are already in the database,
// so returning to it and adding sets only saves the new ones.
// queue items come from generateDailyMenu: { exercise, group, weight, reps, sets, repLow, repHigh, reason }
export function sessionReducer(state, action) {
  switch (action.type) {
    case 'START': {
      const queue = action.queue
      // item.doneToday: sets already saved earlier today (START AGAIN).
      const done = queue.map(q => q.doneToday || [])
      const first = Math.max(0, done.findIndex(d => d.length === 0))
      const state = { queue, index: first, weight: 0, reps: 0, done, savedCount: done.map(d => d.length), startedAt: Date.now(), finished: false }
      return goTo(state, first)
    }
    case 'ADJUST': {
      if (action.field === 'weight') return { ...state, weight: Math.max(0, Math.round((state.weight + action.delta) * 4) / 4) }
      return { ...state, reps: Math.min(100, Math.max(1, state.reps + action.delta)) }
    }
    // Logs today's target, or the numbers actually done when they differ
    // (action.weight / action.reps). A changed weight carries to the next set;
    // the reps go back to the target.
    case 'LOG_SET': {
      const weight = action.weight ?? state.weight
      const reps = action.reps ?? state.reps
      const done = state.done.map((sets, i) => (i === state.index ? [...sets, { weight, reps }] : sets))
      return { ...state, done, weight, reps: state.queue[state.index].reps }
    }
    case 'UNDO_SET': {
      if (state.done[state.index].length <= state.savedCount[state.index]) return state
      const done = state.done.map((sets, i) => (i === state.index ? sets.slice(0, -1) : sets))
      return { ...state, done }
    }
    case 'MARK_SAVED':
      return { ...state, savedCount: state.savedCount.map((n, i) => (i === action.index ? action.count : n)) }
    case 'GOTO':
      return goTo(state, action.index)
    case 'NEXT': {
      const index = nextPending(state)
      return index === -1 ? { ...state, finished: true } : goTo(state, index)
    }
    case 'FINISH':
      return { ...state, finished: true }
    case 'RESET':
      return null
    default:
      return state
  }
}

function goTo(state, index) {
  const last = state.done[index].at(-1)
  const base = last || state.queue[index]
  return { ...state, index, weight: base.weight, reps: base.reps }
}

// The next exercise with no sets yet: first the ones after this one, then any
// put off earlier. -1 = nothing left, so the button says 「終わる」.
export function nextPending(state) {
  const n = state.queue.length
  for (let k = 1; k < n; k++) {
    const i = (state.index + k) % n
    if (state.done[i].length === 0) return i
  }
  return -1
}

// Step for the kg stepper: small for dumbbells / light weights.
export function weightStep(weight) {
  return weight < 20 ? 1 : 2.5
}

export function setsGuide(item) {
  const max = item.sets || 3
  // マイセット: the user's own numbers, so no range
  if (item.reason === 'custom') return `目標 ${item.reps}回 × ${max}セット`
  return `目安 ${item.repLow}〜${item.repHigh}回 × ${Math.max(2, max - 1)}〜${max}セット`
}

export const formatSet = (s) => `${s.weight > 0 ? `${s.weight}kg` : '自重'} × ${s.reps}`
