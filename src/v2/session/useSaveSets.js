import { useQueryClient } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import { insertWorkoutRecord } from '../../data/queries'
import { queryKeys } from '../../data/queryClient'
import { enqueue, isNetworkError } from '../../data/outbox'
import { setsToRecords } from '../../features/workout/GuidedSession/sessionRecords'

// Saves one exercise's sets as soon as the user leaves it (not only at the
// very end), so closing the app mid-workout loses at most the current one.
// No signal at the gym → parked in the outbox and shown in the records anyway.
export function useSaveSets() {
  const queryClient = useQueryClient()

  return async function saveSets(item, sets) {
    if (!sets.length) return { queued: false }
    let queued = false
    for (const rec of setsToRecords(item.exercise, item.group, sets)) {
      try {
        await insertWorkoutRecord(supabase, rec)
      } catch (err) {
        if (!isNetworkError(err)) throw err
        enqueue(rec)
        queued = true
        const now = new Date().toISOString()
        queryClient.setQueryData(queryKeys.workoutRecords, (old = []) => [{
          id: `pending-${now}-${old.length}`, date: now, exercise: rec.exercise, weight: rec.weight, reps: rec.reps,
          sets: rec.sets, group: rec.group, volume: rec.weight * rec.reps * rec.sets,
          est1rm: Math.round(rec.weight * (1 + rec.reps / 30)),
        }, ...old])
      }
    }
    if (!queued) await queryClient.invalidateQueries({ queryKey: queryKeys.workoutRecords })
    return { queued }
  }
}
