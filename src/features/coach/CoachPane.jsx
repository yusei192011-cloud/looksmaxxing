import { useEffect, useRef, useState } from 'react'
import { useLang } from '../../i18n/LangContext'
import { storageKey } from '../../lib/demo'
import { COACH, OPENING_THREAD, QUICK_QUESTIONS, SENT_NOTE } from './coachContent'

// Prototype of the human-coaching channel: messages are kept on this device
// only. The real version needs a backend so the coach can read and reply.
const THREAD_KEY = storageKey('lm_coach_thread_v1')

function loadThread() {
  try { return JSON.parse(localStorage.getItem(THREAD_KEY) || 'null') ?? OPENING_THREAD } catch { return OPENING_THREAD }
}

export default function CoachPane() {
  const { t } = useLang()
  const [thread, setThread] = useState(loadThread)
  const [draft, setDraft] = useState('')
  const endRef = useRef(null)
  const mounted = useRef(false)

  useEffect(() => {
    try { localStorage.setItem(THREAD_KEY, JSON.stringify(thread)) } catch { /* in-memory only */ }
    // Opening the tab should show the coach's profile, not jump to the end.
    if (mounted.current) endRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' })
    mounted.current = true
  }, [thread])

  const send = (text) => {
    const body = text.trim()
    if (!body) return
    setThread(prev => [...prev, { from: 'me', text: body }, { from: 'system', text: SENT_NOTE }])
    setDraft('')
  }

  return (
    <div id="pane-coach" className="pane on" role="tabpanel">
      <div className="sec">
        <div className="coach-profile">
          <div className="senpai-avatar lg">{COACH.name.slice(0, 1)}</div>
          <div style={{ minWidth: 0 }}>
            <div className="coach-name">{COACH.name}<span className="coach-role">{COACH.role}</span></div>
            <div className="coach-bio">{COACH.bio}</div>
          </div>
        </div>
        <div className="coach-reply-note">{t('coach_reply_note')}</div>
      </div>

      <div className="sec coach-thread">
        {thread.map((m, i) => (
          m.from === 'system'
            ? <div className="coach-system" key={i}>{m.text}</div>
            : <div className={`coach-msg ${m.from}`} key={i}>{m.text}</div>
        ))}
        <div ref={endRef} />
      </div>

      <div className="sec">
        <div className="coach-quick">
          {QUICK_QUESTIONS.map(q => (
            <button key={q} className="coach-chip" onClick={() => send(q)}>{q}</button>
          ))}
        </div>
        <form className="coach-input" onSubmit={(e) => { e.preventDefault(); send(draft) }}>
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={t('coach_placeholder')}
            rows={2}
          />
          <button type="submit" className="coach-send" disabled={!draft.trim()}>{t('coach_send')}</button>
        </form>
      </div>
    </div>
  )
}
