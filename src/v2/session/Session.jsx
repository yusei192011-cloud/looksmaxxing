import { useEffect, useState } from 'react'
import { useToast } from '../../components/Toast'
import { slugForExercise } from '../../features/workout/exerciseIcons'
import { Icon, PlayIcon } from '../icons'
import Sheet from '../components/Sheet'
import DialSheet from '../components/DialSheet'
import { formatWeight } from '../components/Wheel'
import { formVideoUrl } from '../home/homeData'
import { coachFollowUp, coachLine } from './coachLines'
import { formatSet, nextPending, setsGuide } from './sessionState'
import { useSaveSets } from './useSaveSets'
import { REST_OPTIONS, formatClock, loadAutoStart, useRestTimer } from './useRestTimer'

// Big compound lifts get a longer default rest (2 min), the rest 90 s.
const HEAVY = new Set(['bench-press', 'incline-bench-press', 'squat', 'deadlift', 'leg-press', 'overhead-press', 'dumbbell-bench-press'])
const defaultRest = (item) => (HEAVY.has(slugForExercise(item.exercise)) ? 120 : 90)

export default function Session({ session, dispatch }) {
  const { showToast } = useToast()
  const saveSets = useSaveSets()
  const [closeOpen, setCloseOpen] = useState(false)
  const [listOpen, setListOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const item = session.queue[session.index]
  const sets = session.done[session.index]
  const timer = useRestTimer(defaultRest(item))
  const unsaved = sets.length - session.savedCount[session.index]
  const pending = nextPending(session)
  // 「ちがう数字で記録」: the dials open only when the set differed from the
  // target, so a stray flick can't change today's numbers.
  const [actualFor, setActualFor] = useState(null)

  // After the planned sets: a 「おわり」 screen with the rest running and the
  // next exercise shown, until the user taps on. Nothing switches by itself.
  const [between, setBetween] = useState(false)

  // New exercise → its own default rest, timer stopped.
  useEffect(() => { timer.reset(defaultRest(item)) }, [session.index]) // eslint-disable-line react-hooks/exhaustive-deps

  const saveCurrent = async () => {
    if (unsaved <= 0) return true
    try {
      const { queued } = await saveSets(item, sets.slice(session.savedCount[session.index]))
      dispatch({ type: 'MARK_SAVED', index: session.index, count: sets.length })
      if (queued) showToast('電波がないので、つながったら送ります')
      return true
    } catch {
      showToast('保存できませんでした。もう一度押してみよう！')
      return false
    }
  }

  const logSet = async (actual) => {
    dispatch({ type: 'LOG_SET', ...actual })
    if (navigator.vibrate) navigator.vibrate(15)
    const all = [...sets, { weight: actual?.weight ?? session.weight, reps: actual?.reps ?? session.reps }]
    // The last of today's sets: save, then go on to the next exercise with the rest running.
    if (all.length === (item.sets || 3) && pending !== -1) {
      setBusy(true)
      try {
        const { queued } = await saveSets(item, all.slice(session.savedCount[session.index]))
        dispatch({ type: 'MARK_SAVED', index: session.index, count: all.length })
        if (queued) showToast('電波がないので、つながったら送ります')
      } catch {
        setBusy(false)
        showToast('保存できませんでした。「次の種目へ」をもう一度押してみよう！')
        return
      }
      setBusy(false)
      setBetween(true)
      timer.start(defaultRest(item))
      window.scrollTo(0, 0)
      return
    }
    if (loadAutoStart()) timer.start()
  }

  const next = async () => {
    setBusy(true)
    const ok = await saveCurrent()
    setBusy(false)
    if (ok) dispatch({ type: 'NEXT' })
  }

  // Jump to any exercise from the list (e.g. back to one put off earlier).
  const jump = async (index) => {
    setListOpen(false)
    if (index === session.index) return
    setBusy(true)
    const ok = await saveCurrent()
    setBusy(false)
    if (ok) dispatch({ type: 'GOTO', index })
  }

  const endNow = async (save) => {
    if (save) {
      setBusy(true)
      const ok = await saveCurrent()
      setBusy(false)
      if (!ok) return
    }
    setCloseOpen(false)
    dispatch({ type: 'FINISH' })
  }

  if (session.finished) return <Finished session={session} onHome={() => dispatch({ type: 'RESET' })} />

  const nextLabel = pending === -1 ? '終わる' : sets.length ? '次の種目へ' : 'あとに回す'

  if (between && pending !== -1) {
    const up = session.queue[pending]
    return (
      <Between item={item} sets={sets} next={up} timer={timer}
        onNext={() => { setBetween(false); dispatch({ type: 'NEXT' }) }}
        onMore={() => { setBetween(false); timer.stop() }} />
    )
  }

  return (
    <div className="v2-session v2-rise-in">
      <div className="v2-session-top">
        <button className="v2-round" aria-label="筋トレを終える" onClick={() => setCloseOpen(true)}><Icon name="close" size={18} /></button>
        <button className="v2-pill" onClick={() => setListOpen(true)} aria-label={`種目の一覧（${session.queue.length}種目中${session.index + 1}つ目）`}>
          {session.index + 1} / {session.queue.length}<span aria-hidden="true">▾</span>
        </button>
        <a className="v2-round" href={formVideoUrl(item.exercise)} target="_blank" rel="noopener noreferrer" aria-label={`${item.exercise}のフォーム動画を見る`}><PlayIcon size={14} /></a>
      </div>

      <h1 className="v2-session-name v2-push-in" key={`n${session.index}`}>{item.exercise}</h1>
      <div className="v2-sub v2-push-in" style={{ marginTop: 4, animationDelay: '.04s' }} key={`g${session.index}`}>{setsGuide(item)}</div>

      <div className="v2-coach v2-push-in" style={{ animationDelay: '.08s' }} key={`c${session.index}`}>
        <div className="v2-coach-avatar" aria-hidden="true">コ</div>
        <div className="v2-coach-thread">
          <p className="v2-coach-bubble">{coachLine(item)}</p>
          <CoachReply key={`${session.index}-${sets.length}`} text={coachFollowUp(item, sets)} />
        </div>
      </div>

      <section className="v2-card v2-session-card" aria-label="セットの記録">
        {sets.length > 0 && (
          <div className="v2-chips">
            {sets.map((s, i) => <span key={i} className="v2-chip">{formatSet(s)}</span>)}
            {unsaved > 0 && (
              <button className="v2-chip-undo" onClick={() => dispatch({ type: 'UNDO_SET' })} aria-label="最後のセットを取り消す">取り消す</button>
            )}
          </div>
        )}
        <div className="v2-target" aria-label={`${sets.length + 1}セット目の目標：${formatWeight(session.weight)}${session.weight > 0 ? 'kg' : ''}、${session.reps}回`}>
          <span className="v2-target-label">{sets.length + 1}セット目</span>
          <span className="v2-target-nums" aria-hidden="true">
            <b>{formatWeight(session.weight)}</b>{session.weight > 0 && <small>kg</small>}
            <i>×</i>
            <b>{session.reps}</b><small>回</small>
          </span>
        </div>
        <button className="v2-primary" onClick={() => logSet()} disabled={busy}>この通りできた</button>
        <button className="v2-text-btn v2-actual-btn" onClick={() => setActualFor({ exercise: item.exercise, weight: session.weight, reps: session.reps })}>ちがう数字で記録</button>
      </section>

      <section className="v2-card v2-rest-card" aria-label="休憩タイマー">
        <div className="v2-row-between">
          <div className="v2-card-title">休憩</div>
          <div className="v2-seg" role="radiogroup" aria-label="休憩の長さ">
            {REST_OPTIONS.map(s => (
              <button key={s} role="radio" aria-checked={timer.duration === s} className={timer.duration === s ? 'on' : ''} onClick={() => timer.choose(s)}>
                {s < 120 ? `${s}秒` : `${s / 60}分`}
              </button>
            ))}
          </div>
        </div>
        {timer.finished ? (
          <div className="v2-clock-over" role="timer" aria-live="assertive">
            <span>休憩おわり！準備できたら次へ</span>
            <b>+{formatClock(timer.overtime)}</b>
          </div>
        ) : (
          <div className={`v2-clock${timer.running ? ' running' : ''}`} role="timer">{formatClock(timer.remaining)}</div>
        )}
        {timer.running ? (
          <div className="v2-rest-actions">
            <button className="v2-outline" onClick={() => timer.extend(30)}>＋30秒</button>
            <button className="v2-outline" onClick={timer.stop}>やめる</button>
          </div>
        ) : (
          <button className="v2-outline" onClick={() => timer.start()}>▶ スタート</button>
        )}
      </section>

      <div className="v2-session-bottom">
        <button className={pending === -1 && sets.length ? 'v2-primary' : 'v2-outline'} onClick={next} disabled={busy}>{busy ? '保存中…' : nextLabel}</button>
      </div>

      <DialSheet item={actualFor} title="実際にできた数字" fields={['weight', 'reps']}
        onSave={({ weight, reps }) => { setActualFor(null); logSet({ weight, reps }) }}
        onClose={() => setActualFor(null)} />

      <Sheet open={closeOpen} title="ここで終わる？" onClose={() => setCloseOpen(false)}>
        <p className="v2-entry-desc" style={{ marginBottom: 16 }}>
          終わった種目は保存済みです。{unsaved > 0 ? `今の種目の${unsaved}セットも保存します。` : ''}
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'center' }}>
          <button className="v2-primary" onClick={() => endNow(true)} disabled={busy}>保存して終わる</button>
          <button className="v2-outline" onClick={() => setCloseOpen(false)}>続ける</button>
          {unsaved > 0 && (
            <button className="v2-text-btn" onClick={() => endNow(false)}>今の種目は保存せずに終わる</button>
          )}
        </div>
      </Sheet>

      <Sheet open={listOpen} title="今日のメニュー" onClose={() => setListOpen(false)}>
        <ul className="v2-ex-list">
          {session.queue.map((q, i) => {
            const n = session.done[i].length
            const status = i === session.index ? 'いまここ' : n ? `${n}セット` : i < session.index ? 'あとで' : 'これから'
            return (
              <li key={q.exercise}>
                <button onClick={() => jump(i)} aria-current={i === session.index ? 'step' : undefined} disabled={busy}>
                  <span className="v2-menu-name">{q.exercise}</span>
                  <span className={`v2-ex-status${n ? ' done' : ''}`}>{status}</span>
                </button>
              </li>
            )
          })}
        </ul>
        <p className="v2-fine" style={{ marginTop: 12 }}>タップした種目に移れます。あとに回した種目も、ここから戻れます</p>
      </Sheet>
    </div>
  )
}

function Finished({ session, onHome }) {
  const rows = session.queue.map((item, i) => ({ item, sets: session.done[i] })).filter(r => r.sets.length)
  const total = rows.reduce((n, r) => n + r.sets.length, 0)
  const minutes = Math.max(1, Math.round((Date.now() - session.startedAt) / 60000))
  return (
    <div className="v2-entry">
      <div className="v2-entry-body v2-enter" style={{ paddingTop: 64 }}>
        <h1 className="v2-q">{total ? 'おつかれさま！' : '今日はここまで'}</h1>
        <p className="v2-entry-desc">{total ? `${rows.length}種目・${total}セット・${minutes}分。しっかり記録しました！` : '記録したセットはありませんでした。また次がんばろう！'}</p>
        {rows.length > 0 && (
          <div className="v2-card" style={{ margin: 0 }}>
            <ul className="v2-menu">
              {rows.map(r => (
                <li key={r.item.exercise} style={{ alignItems: 'flex-start', padding: '10px 0' }}>
                  <span className="v2-menu-name">{r.item.exercise}</span>
                  <span className="v2-sub" style={{ textAlign: 'right', whiteSpace: 'pre-line' }}>{r.sets.map(formatSet).join('\n')}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <div className="v2-entry-actions">
        <button className="v2-primary" onClick={onHome}>ホームに戻る</button>
      </div>
    </div>
  )
}

// コーチの2つ目の吹き出し：「…」と入力中が出てから届く、チャットのような見せ方。
function CoachReply({ text }) {
  const [typing, setTyping] = useState(true)
  useEffect(() => {
    const t = setTimeout(() => setTyping(false), 750)
    return () => clearTimeout(t)
  }, [])
  return typing
    ? <p className="v2-coach-bubble v2-coach-typing" aria-hidden="true"><span /><span /><span /></p>
    : <p className="v2-coach-bubble v2-pop" aria-live="polite">{text}</p>
}

// 種目と種目の間：終わった種目のまとめ・休憩・次の種目を1画面で見せる。
function Between({ item, sets, next, timer, onNext, onMore }) {
  return (
    <div className="v2-session v2-between v2-rise-in">
      <div className="v2-between-done v2-enter">
        <div className="v2-between-check" aria-hidden="true">
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
        </div>
        <h1 className="v2-between-title">{item.exercise}<br />おわり！</h1>
        <div className="v2-chips" style={{ justifyContent: 'center' }}>
          {sets.map((s, i) => <span key={i} className="v2-chip">{formatSet(s)}</span>)}
        </div>
      </div>

      <div className="v2-coach" style={{ margin: '18px 16px 0' }}>
        <div className="v2-coach-avatar" aria-hidden="true">コ</div>
        <div className="v2-coach-thread">
          <CoachReply text="おつかれさま！休憩して、息が整ったら次の種目へいこう！" />
        </div>
      </div>

      <section className="v2-card v2-rest-card" aria-label="休憩タイマー">
        <div className="v2-card-title">休憩</div>
        {timer.finished ? (
          <div className="v2-clock-over" role="timer" aria-live="assertive">
            <span>休憩おわり！準備できたら次へ</span>
            <b>+{formatClock(timer.overtime)}</b>
          </div>
        ) : (
          <div className={`v2-clock${timer.running ? ' running' : ''}`} role="timer">{formatClock(timer.remaining)}</div>
        )}
        {timer.running && (
          <div className="v2-rest-actions">
            <button className="v2-outline" onClick={() => timer.extend(30)}>＋30秒</button>
          </div>
        )}
      </section>

      <section className="v2-card v2-between-next" aria-label="次の種目">
        <span className="v2-sub">次は</span>
        <b className="v2-between-next-name">{next.exercise}</b>
        <span className="v2-between-next-load">{formatWeight(next.weight)}{next.weight > 0 ? 'kg' : ''} × {next.reps}回</span>
      </section>

      <div className="v2-session-bottom" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
        <button className="v2-primary" onClick={onNext}>次の種目へ</button>
        <button className="v2-text-btn" style={{ padding: '10px 8px', fontSize: 14 }} onClick={onMore}>この種目をもう1セット</button>
      </div>
    </div>
  )
}
