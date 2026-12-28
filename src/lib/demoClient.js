// Stand-in for the Supabase client in demo mode. Implements only the slice of
// the API the data layer uses (auth session/user, and select/order/eq/
// maybeSingle/insert/upsert/delete on a table), backed by sessionStorage so an
// iPhone reloading the tab mid-demo doesn't wipe it.
const STORE_KEY = 'lm_demo_db_v1'
const USER = { id: 'demo-user' }
const DAY_MS = 86400000

// Four weeks of a beginner training ~3x/week with slowly rising weights, so
// the menu, history, charts and Stage progress all have something to show.
function seed() {
  const now = Date.now()
  const at = (daysAgo, hour = 19) => {
    const d = new Date(now - daysAgo * DAY_MS)
    d.setHours(hour, 0, 0, 0)
    return d.toISOString()
  }
  const rotation = [
    { group: 'chest', lifts: [['ベンチプレス', 30, 2.5], ['ダンベルプレス', 10, 1], ['腕立て伏せ', 0, 0]] },
    { group: 'back', lifts: [['ラットプルダウン', 25, 2.5], ['ダンベルロウ', 10, 1], ['シーテッドロウ', 25, 2.5]] },
    { group: 'legs', lifts: [['スクワット', 30, 5], ['レッグプレス', 50, 5], ['レッグカール', 15, 2.5]] },
    { group: 'shoulder', lifts: [['ショルダープレス', 6, 1], ['サイドレイズ', 3, 0.5]] },
  ]
  const trainingDays = [27, 25, 23, 20, 18, 16, 13, 11, 9, 6, 4, 2]
  const workouts = []
  trainingDays.forEach((daysAgo, i) => {
    const day = rotation[i % rotation.length]
    const cycle = Math.floor(i / rotation.length)
    day.lifts.forEach(([exercise, base, step], j) => {
      workouts.push({
        id: `w${i}-${j}`, created_at: at(daysAgo), exercise, group: day.group,
        weight: base + step * cycle, reps: base === 0 ? 8 + cycle * 2 : 10, sets: 3,
      })
    })
  })
  const weights = [64.0, 64.3, 64.2, 64.8, 65.1, 65.0, 65.6]
  const bodyWeights = weights.map((weight, i) => ({ id: `b${i}`, created_at: at(27 - i * 4, 8), weight }))
  // `?demo` walks through onboarding first; `?demo=home` skips straight to
  // Home with a finished profile, for showing the app repeatedly.
  const profiles = new URLSearchParams(location.search).get('demo') === 'home'
    ? [{ id: USER.id, member_no: 12, nickname: 'タクヤ', experience: 'beginner', body_type: 'skinny', goal: 'lean_muscle', frequency: 3, height_cm: 172, weight_kg: 64 }]
    : []
  return { workout_records: workouts, body_weight_records: bodyWeights, condition_checkins: [], user_profiles: profiles }
}

function load() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORE_KEY) || 'null')
    if (saved) return saved
  } catch { /* storage unavailable: fall through to a fresh seed */ }
  return seed()
}

const db = load()

function persist() {
  try { sessionStorage.setItem(STORE_KEY, JSON.stringify(db)) } catch { /* in-memory only */ }
}

function from(table) {
  let op = 'select', payload = null, conflictCols = ['id'], single = false, orderBy = null
  const filters = []
  const matches = (row) => filters.every(([col, val]) => row[col] === val)

  const run = () => {
    const rows = db[table] || (db[table] = [])
    if (op === 'insert') {
      rows.push({ id: crypto.randomUUID(), created_at: new Date().toISOString(), ...payload })
    } else if (op === 'upsert') {
      const existing = rows.find(r => conflictCols.every(c => r[c] === payload[c]))
      if (existing) Object.assign(existing, payload)
      else rows.push({ id: payload.id ?? crypto.randomUUID(), created_at: new Date().toISOString(), ...payload })
    } else if (op === 'update') {
      rows.filter(matches).forEach(r => Object.assign(r, payload))
    } else if (op === 'delete') {
      db[table] = rows.filter(r => !matches(r))
    } else {
      let out = rows.filter(matches).map(r => ({ ...r }))
      if (orderBy) {
        const { col, ascending } = orderBy
        out.sort((a, b) => (a[col] < b[col] ? -1 : a[col] > b[col] ? 1 : 0) * (ascending ? 1 : -1))
      }
      return { data: single ? (out[0] ?? null) : out, error: null }
    }
    persist()
    return { data: null, error: null }
  }

  const builder = {
    select: () => builder,
    order: (col, { ascending = true } = {}) => { orderBy = { col, ascending }; return builder },
    eq: (col, val) => { filters.push([col, val]); return builder },
    maybeSingle: () => { single = true; return builder },
    insert: (row) => { op = 'insert'; payload = row; return builder },
    upsert: (row, opts) => {
      op = 'upsert'; payload = row
      if (opts?.onConflict) conflictCols = opts.onConflict.split(',')
      return builder
    },
    update: (row) => { op = 'update'; payload = row; return builder },
    delete: () => { op = 'delete'; return builder },
    then: (resolve, reject) => Promise.resolve().then(run).then(resolve, reject),
  }
  return builder
}

export function createDemoClient() {
  // `?demo=welcome` starts signed out, to show the first-open screen.
  const mode = new URLSearchParams(location.search).get('demo')
  let session = mode === 'welcome' && !sessionStorage.getItem('lm_demo_signed_in') ? null : { user: USER }
  const listeners = new Set()
  return {
    auth: {
      getSession: async () => ({ data: { session }, error: null }),
      getUser: async () => (session
        ? { data: { user: USER }, error: null }
        : { data: { user: null }, error: new Error('not signed in') }),
      signInAnonymously: async () => {
        session = { user: USER }
        try { sessionStorage.setItem('lm_demo_signed_in', '1') } catch { /* ignore */ }
        listeners.forEach(fn => fn('SIGNED_IN', session))
        return { data: { session, user: USER }, error: null }
      },
      onAuthStateChange: (fn) => {
        listeners.add(fn)
        return { data: { subscription: { unsubscribe() { listeners.delete(fn) } } } }
      },
    },
    from,
    // 引継ぎコード: issuing always works; redeeming is never accepted in a demo.
    rpc: async (name) => ({ data: name === 'redeem_transfer_code' ? false : null, error: null }),
  }
}
