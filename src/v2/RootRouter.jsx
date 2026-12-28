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

  if (userId === undefined) return <BootSkeleton />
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
  return <BootSkeleton />
}

// First open on a device: the shape of Home shimmers while data arrives, instead of a blank screen.
function BootSkeleton() {
  return (
    <div className="v2-boot v2-fade" aria-busy="true" aria-label="読み込み中">
      <div className="v2-header">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div className="v2-skel" style={{ width: 120, height: 14 }} />
          <div className="v2-skel" style={{ width: 150, height: 30 }} />
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <div className="v2-skel" style={{ width: 44, height: 44, borderRadius: 22 }} />
          <div className="v2-skel" style={{ width: 44, height: 44, borderRadius: 22 }} />
        </div>
      </div>
      <div className="v2-skel-card">
        <div className="v2-skel" style={{ width: 60, height: 16 }} />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7,1fr)', gap: 4, justifyItems: 'center' }}>
          {Array.from({ length: 7 }, (_, i) => <div key={i} className="v2-skel" style={{ width: 34, height: 34, borderRadius: 17 }} />)}
        </div>
      </div>
      <div className="v2-skel-card">
        <div className="v2-skel" style={{ width: 110, height: 16 }} />
        {[0, 1, 2, 3].map(i => <div key={i} className="v2-skel" style={{ height: 40 }} />)}
        <div className="v2-skel" style={{ height: 52, borderRadius: 26 }} />
      </div>
    </div>
  )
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
