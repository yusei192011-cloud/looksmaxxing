import { useEffect, useRef, useState } from 'react'
import { notifyTimerDone, playAlarm, unlockAudio } from '../../lib/audio'
import { storageKey } from '../../lib/demo'

export const REST_OPTIONS = [60, 90, 120, 180]
const AUTO_KEY = storageKey('lmx_rest_autostart')

// 「このセットを記録」で休憩を自動スタートするか（設定画面で切り替え、ステップ6）
export function loadAutoStart() {
  try { return localStorage.getItem(AUTO_KEY) === '1' } catch { return false }
}
export function saveAutoStart(on) {
  try { localStorage.setItem(AUTO_KEY, on ? '1' : '0') } catch { /* ignore */ }
}

// Counts down to an end time (not by ticks), so it stays right even if the
// phone sleeps and the tab is paused.
export function useRestTimer(initialSeconds) {
  const [duration, setDuration] = useState(initialSeconds)
  const [endAt, setEndAt] = useState(null)
  const [now, setNow] = useState(Date.now())
  const [finished, setFinished] = useState(false)
  const [finishedAt, setFinishedAt] = useState(null)
  const firedRef = useRef(false)

  // Ticks only while running. After the end the clock stays at 0:00: counting the
  // overtime up looked like the timer had started again (1/2).
  useEffect(() => {
    if (!endAt) return
    const id = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(id)
  }, [endAt, finished])

  const remaining = endAt ? Math.max(0, Math.ceil((endAt - now) / 1000)) : duration

  useEffect(() => {
    if (endAt && remaining === 0 && !firedRef.current) {
      firedRef.current = true
      playAlarm()
      notifyTimerDone()
      setFinishedAt(endAt)
      setEndAt(null)
      setFinished(true)
    }
  }, [endAt, remaining])

  const start = (seconds = duration) => {
    unlockAudio()
    firedRef.current = false
    setFinished(false)
    setNow(Date.now())
    setEndAt(Date.now() + seconds * 1000)
  }
  const stop = () => { setEndAt(null); setFinished(false) }
  // Rest is never forced: add time while it runs; after the end it waits quietly.
  const extend = (seconds) => setEndAt(e => (e ? e + seconds * 1000 : e))
  const overtime = finished && finishedAt ? Math.max(0, Math.floor((now - finishedAt) / 1000)) : 0
  const choose = (seconds) => {
    setDuration(seconds)
    if (endAt) start(seconds)
  }

  return { duration, remaining, overtime, running: !!endAt, finished, start, stop, extend, choose, reset: (s) => { setEndAt(null); setFinished(false); setDuration(s) } }
}

export const formatClock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
