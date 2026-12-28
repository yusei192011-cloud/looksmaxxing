import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { useUserProfile } from '../data/useUserProfile'
import { clearCachedData, hydrateQueryCache, readCachedUserId, startPersisting } from './persistCache'
import Entry from './auth/Entry'
import Shell from './Shell'

// No "LOADING..." wait on a returning device: if this device has saved data
// for a user, the app opens straight into it and confirms the session in the
// background. Only the very first open waits for the network.
export default function RootRouter() {
  const queryClient = useQueryClient()
  const [userId, setUserId] = useState(() => {
    const cached = readCachedUserId()
    if (cached && hydrateQueryCache(queryClient)) return cached
    return undefined // unknown yet
  })

  useEffect(() => {
    const apply = (session) => {
      const id = session?.user?.id ?? null
      setUserId(prev => {
        if (prev && prev !== id) {
          // Different (or no) account than the saved data belongs to.
          queryClient.clear()
          clearCachedData()
        }
        return id
      })
    }
    supabase.auth.getSession().then(({ data: { session } }) => apply(session))
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, session) => apply(session))
    return () => subscription.unsubscribe()
  }, [queryClient])

  useEffect(() => {
    if (!userId) return
    return startPersisting(queryClient, userId)
  }, [queryClient, userId])

  if (userId === undefined) return <div className="v2-boot" />
  return <Gate userId={userId} />
}

function Gate({ userId }) {
  const profileQuery = useUserProfile({ enabled: !!userId })
  const profile = profileQuery.data
  // 'entry' stays on until the user leaves the code screen, so the flow isn't
  // cut off when the anonymous sign-in or the new profile arrives mid-way.
  const [entry, setEntry] = useState(false)
  const needsEntry = !userId || (profileQuery.isSuccess && profile === null)
  if (needsEntry && !entry) setEntry(true)

  if (entry) return <Entry hasSession={!!userId} onDone={() => setEntry(false)} />
  if (profile) return <Shell profile={profile} />
  if (profileQuery.isError) return <Offline onRetry={() => profileQuery.refetch()} />
  return <div className="v2-boot" />
}

function Offline({ onRetry }) {
  return (
    <div className="v2-entry">
      <div className="v2-entry-body" style={{ paddingTop: 120 }}>
        <h1 className="v2-q">つながりません</h1>
        <p className="v2-entry-desc">電波のいいところで、もう一度試してみよう！</p>
      </div>
      <div className="v2-entry-actions">
        <button className="v2-primary" onClick={onRetry}>もう一度</button>
      </div>
    </div>
  )
}
