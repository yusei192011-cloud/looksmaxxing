import { useEffect, useReducer } from 'react'
import { storageKey } from '../../lib/demo'
import { sessionReducer } from './sessionState'

const KEY = storageKey('lmx_session_v2')
const MAX_AGE_MS = 8 * 3600 * 1000

// iPhone reloads a backgrounded web app; keep the workout on the phone so it
// comes back where it was.
function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null')
    if (saved?.session?.savedCount && Date.now() - saved.savedAt < MAX_AGE_MS) return saved.session
  } catch { /* start clean */ }
  return null
}

export function useSession() {
  const [session, dispatch] = useReducer(sessionReducer, null, load)

  useEffect(() => {
    try {
      if (session) localStorage.setItem(KEY, JSON.stringify({ session, savedAt: Date.now() }))
      else localStorage.removeItem(KEY)
    } catch { /* storage unavailable */ }
  }, [session])

  return { session, dispatch, start: (queue) => dispatch({ type: 'START', queue }) }
}
