// Startup speed: the last-seen data is saved on the device and shown at once
// on the next open, while React Query refetches in the background. The old app
// showed "LOADING..." until the session check AND the profile fetch finished
// one after the other (plus retries) — that was the slow start.
import { queryKeys } from '../data/queryClient'
import { storageKey } from '../lib/demo'
import { RECORDS_CACHE_KEY } from '../data/useWorkoutRecords'

const KEY = storageKey('lmx_cache_v1')
const PERSISTED = [
  queryKeys.userProfile,
  queryKeys.workoutRecords,
  queryKeys.bodyWeightRecords,
  queryKeys.conditionCheckins,
  queryKeys.mySets,
]

export function readCachedUserId() {
  try {
    return JSON.parse(localStorage.getItem(KEY))?.userId ?? null
  } catch {
    return null
  }
}

// Seeds the query cache with saved data, marked as already old so every query
// still refetches when its screen mounts.
export function hydrateQueryCache(queryClient) {
  let saved
  try {
    saved = JSON.parse(localStorage.getItem(KEY))
  } catch {
    return false
  }
  if (!saved?.entries) return false
  for (const key of PERSISTED) {
    const name = key[0]
    if (name in saved.entries) {
      queryClient.setQueryData(key, saved.entries[name], { updatedAt: 1 })
    }
  }
  return true
}

// Also drops the records hook's own offline copy, so another account's
// records can never show up after switching.
export function clearCachedData() {
  try {
    localStorage.removeItem(KEY)
    localStorage.removeItem(RECORDS_CACHE_KEY)
  } catch { /* ignore */ }
}

// Saves the persisted queries whenever one of them gets fresh data.
export function startPersisting(queryClient, userId) {
  let timer = null
  const save = () => {
    const entries = {}
    for (const key of PERSISTED) {
      const state = queryClient.getQueryState(key)
      if (state?.status === 'success') entries[key[0]] = state.data
    }
    try {
      localStorage.setItem(KEY, JSON.stringify({ userId, savedAt: Date.now(), entries }))
    } catch { /* storage full or unavailable: startup just won't be instant */ }
  }
  const unsubscribe = queryClient.getQueryCache().subscribe(event => {
    if (event.type !== 'updated' || event.action?.type !== 'success') return
    if (!PERSISTED.some(k => k[0] === event.query.queryKey[0])) return
    clearTimeout(timer)
    timer = setTimeout(save, 300)
  })
  return () => {
    clearTimeout(timer)
    unsubscribe()
  }
}
