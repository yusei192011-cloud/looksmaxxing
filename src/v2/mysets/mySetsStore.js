import { useEffect, useSyncExternalStore } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import { queryKeys } from '../../data/queryClient'
import { storageKey } from '../../lib/demo'

// マイセット: menus the user builds, with their own weight / reps / sets.
// Saved in Supabase (table my_sets, migration 0004) so the 引継ぎコード moves them too.
// Shape: { id, name, items: [{ exercise, group, weight, reps, sets }] }

/* ---------- which menu Home shows: 'auto' (おまかせ) or a set id. Per phone. ---------- */
const SOURCE_KEY = storageKey('lmx_menu_source')
let source = (() => { try { return JSON.parse(localStorage.getItem(SOURCE_KEY)) ?? 'auto' } catch { return 'auto' } })()
const listeners = new Set()
export function chooseSource(next) {
  source = next
  try { localStorage.setItem(SOURCE_KEY, JSON.stringify(next)) } catch { /* ignore */ }
  listeners.forEach(l => l())
}
const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l) }

/* ---------- data ---------- */
async function fetchMySets() {
  const { data, error } = await supabase.from('my_sets').select('*').order('created_at', { ascending: true })
  if (error) throw error
  return (data || []).map(r => ({ id: r.id, name: r.name, items: r.items || [] }))
}

async function upsertMySet(set) {
  const { data: u, error: ue } = await supabase.auth.getUser()
  if (ue) throw ue
  const { error } = await supabase.from('my_sets').upsert({
    id: set.id, user_id: u.user.id, name: set.name, items: set.items, updated_at: new Date().toISOString(),
  })
  if (error) throw error
}

async function removeMySet(id) {
  const { error } = await supabase.from('my_sets').delete().eq('id', id)
  if (error) throw error
}

export function useMySets() {
  const query = useQuery({ queryKey: queryKeys.mySets, queryFn: fetchMySets, initialData: [], initialDataUpdatedAt: 0 })
  useMoveLocalSets(query)
  const chosen = useSyncExternalStore(subscribe, () => source)
  const sets = query.data
  // A deleted set can't stay selected.
  const current = chosen === 'auto' || sets.some(x => x.id === chosen) ? chosen : 'auto'
  return { sets, source: current, selected: sets.find(x => x.id === current) ?? null }
}

// Optimistic: the list changes at once; if saving fails it goes back and the caller shows a toast.
function useOptimisticSets(mutationFn, apply) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn,
    onMutate: async (arg) => {
      await qc.cancelQueries({ queryKey: queryKeys.mySets })
      const prev = qc.getQueryData(queryKeys.mySets)
      qc.setQueryData(queryKeys.mySets, (list = []) => apply(list, arg))
      return { prev }
    },
    onError: (_e, _arg, ctx) => qc.setQueryData(queryKeys.mySets, ctx?.prev),
    onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.mySets }),
  })
}
export const useSaveMySet = () => useOptimisticSets(upsertMySet, (list, set) =>
  (list.some(x => x.id === set.id) ? list.map(x => (x.id === set.id ? set : x)) : [...list, set]))
export const useDeleteMySet = () => useOptimisticSets(removeMySet, (list, id) => list.filter(x => x.id !== id))

export const newSetId = () => crypto.randomUUID()

// Sets made before 12/28 lived only on the phone: upload them once, then forget the local copy.
const LEGACY_KEY = storageKey('lmx_mysets')
let moving = false
function useMoveLocalSets(query) {
  const qc = useQueryClient()
  useEffect(() => {
    if (moving || !query.isSuccess || query.isFetching || query.dataUpdatedAt === 0) return
    let legacy
    try { legacy = JSON.parse(localStorage.getItem(LEGACY_KEY)) } catch { legacy = null }
    if (!Array.isArray(legacy) || !legacy.length) return
    moving = true
    ;(async () => {
      try {
        for (const s of legacy) {
          const id = crypto.randomUUID()
          await upsertMySet({ id, name: s.name, items: s.items })
          if (source === s.id) chooseSource(id)
        }
        localStorage.removeItem(LEGACY_KEY)
        qc.invalidateQueries({ queryKey: queryKeys.mySets })
      } catch { /* try again next open */ } finally { moving = false }
    })()
  }, [query.isSuccess, query.isFetching, query.dataUpdatedAt, qc])
}

// Session queue items, same shape as the generated menu. The user's own numbers are the target.
export function setToQueue(set) {
  return set.items.map(it => ({
    exercise: it.exercise, group: it.group, weight: it.weight, reps: it.reps, sets: it.sets,
    repLow: it.reps, repHigh: it.reps, reason: 'custom',
  }))
}
