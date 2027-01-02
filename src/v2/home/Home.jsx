import { useMemo, useState } from 'react'
import { useWorkoutRecords } from '../../data/useWorkoutRecords'
import { useConditionCheckins, useUpsertConditionCheckin } from '../../data/useConditionCheckins'
import { generateDailyMenu, planAhead } from '../../features/home/generateDailyMenu'
import { getPlan } from '../../features/home/menuPlan'
import { sessionsThisWeek } from '../../features/home/weeklyStats'
import { GROUPS } from '../../features/workout/groups'
import { toLocalDateStr, todayLocalDate } from '../../lib/formatDate'
import { Icon, PlayIcon } from '../icons'
import Plate from '../components/Plate'
import Sheet from '../components/Sheet'
import CountUp from '../components/CountUp'
import { useToast } from '../../components/Toast'
import { chooseSource, setToQueue, useMySets } from '../mysets/mySetsStore'
import {
  MINUTE_OPTIONS, buildWeek, exerciseCountFor, formVideoUrl, formatLoad, greeting, loadFocus, loadMinutes, loadSplit, saveMinutes,
} from './homeData'

const GROUP_JA = Object.fromEntries(GROUPS.map(g => [g.id, g.name.ja]))
const TRAINABLE = GROUPS.filter(g => g.id !== 'other').map(g => g.id)
const STATUS = [
  { id: 'good', label: '良好', desc: 'いつも通り動ける' },
  { id: 'normal', label: 'ふつう', desc: '可もなく不可もなく' },
  // 12/31: only 'pain' takes the part out. A light ache is no reason to skip (根拠.md
  // theme 11); a bad one that hurts to move counts the same as pain.
  { id: 'sore', label: '筋肉痛（軽め）', desc: '張りはあるけど、ふつうに動かせる' },
  { id: 'pain', label: 'ひどい筋肉痛・痛み', desc: '動かすと痛い・いつもと違う痛み' },
]

export default function Home({ profile, onStart, onOpenRecords, onOpenSettings, onOpenMySets }) {
  const { data: records } = useWorkoutRecords()
  const { data: checkins } = useConditionCheckins()
  const upsertCheckin = useUpsertConditionCheckin()
  const [minutes, setMinutes] = useState(loadMinutes)
  const [checkGroups, setCheckGroups] = useState(null) // body parts asked about before starting
  const [answers, setAnswers] = useState({})
  const [split] = useState(loadSplit)
  const [focus] = useState(loadFocus)
  const [aheadOpen, setAheadOpen] = useState(false)
  const [sourceOpen, setSourceOpen] = useState(false)
  const { sets: mySets, selected: mySet } = useMySets()
  const { showToast } = useToast()
  const [conditionOpen, setConditionOpen] = useState(false)
  const today = todayLocalDate()
  const now = new Date()

  const statusByGroup = useMemo(
    () => Object.fromEntries(checkins.filter(c => c.date === today).map(c => [c.group, c.status])),
    [checkins, today],
  )
  const checkinsToday = useMemo(() => checkins.filter(c => c.date === today), [checkins, today])
  const plan = useMemo(() => getPlan(profile, records), [profile, records])
  const menu = useMemo(() => {
    return generateDailyMenu({
      records, frequency: profile.frequency, lang: 'ja', checkinsToday, profile,
      exerciseCount: exerciseCountFor(minutes, plan.exercises), split, focus,
    })
  }, [records, profile, checkinsToday, minutes, split, focus])
  const ahead = useMemo(() => (aheadOpen ? planAhead({
    records, frequency: profile.frequency, lang: 'ja', profile, split, focus,
    exerciseCount: exerciseCountFor(minutes, plan.exercises),
  }) : null), [aheadOpen, records, profile, split, focus, minutes, plan])
  // Today's session is done: the list starts from the one after it.
  const aheadList = ahead && trainedTodayOf(records, today) ? [...ahead.slice(1), ahead[0]] : ahead
  const week = useMemo(() => buildWeek(records, now), [records]) // eslint-disable-line react-hooks/exhaustive-deps
  const done = sessionsThisWeek(records)
  const trainedToday = week.find(d => d.isToday)?.trained

  const chooseMinutes = (m) => { setMinutes(m); saveMinutes(m) }

  // 慣らしの日（1/2）: a move done for the first time, or after 3+ weeks off, hits
  // hardest with soreness. Those get 2 sets stopped short of the limit; later
  // sessions of the same move are much less sore (根拠.md theme 11). Beginners
  // start on it; people with experience can pick いつも通り.
  const newToIt = !mySet && menu.exercises.some(e => e.reason === 'first' || e.reason === 'return')
  const [ease, setEase] = useState(() => profile.experience === 'complete_beginner' || profile.experience === 'beginner')
  const menuItems = newToIt && ease
    ? menu.exercises.map(e => (e.reason === 'first' || e.reason === 'return' ? { ...e, sets: Math.min(2, e.sets), ease: true } : e))
    : menu.exercises

  // マイセット: the user's own menu replaces おまかせ (it isn't changed by the check-in).
  const queue = mySet ? setToQueue(mySet) : menuItems
  // START AGAIN on the same day: exercises already logged today come in as
  // done, so the session doesn't offer them as これから.
  const begin = (q) => onStart(q.map(item => ({ ...item, doneToday: doneTodayOf(records, today, item.exercise) })))
  const start = () => {
    if (mySet) { begin(queue); return }
    if (!menu.exercises.length) return
    const missing = menu.groups.filter(g => !statusByGroup[g])
    if (missing.length) { setAnswers({}); setCheckGroups(missing); return }
    begin(menuItems)
  }
  const answer = (group, status) => {
    setAnswers(a => ({ ...a, [group]: status }))
    upsertCheckin.mutate({ group, status, date: today })
  }
  const allAnswered = checkGroups?.every(g => answers[g])
  const anyHurt = checkGroups?.some(g => answers[g] === 'pain')
  const startAfterCheckin = () => {
    setCheckGroups(null)
    // pain: the menu regenerates without that body part; let them see it first.
    if (anyHurt) { showToast('メニューを組み直しました。確かめてからはじめてみよう！'); return }
    begin(menuItems)
  }

  const title = mySet ? mySet.name : menu.restDay ? '休みの日' : (menu.title ?? `${GROUP_JA[menu.targetGroup]}の日`)
  // 1/2: the big heading shows just the parts (「胸・肩」), with a small English kicker
  // above it, instead of 「胸・肩の日」 in a rounded font, which read as cheap.
  const kicker = mySet ? 'MY SET' : menu.restDay ? 'REST DAY' : "TODAY'S FOCUS"
  const heading = mySet ? mySet.name : menu.restDay ? '休み' : title.replace(/の日$/, '')

  return (
    <>
      <header className="v2-header">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
          <div className="v2-kicker"><span aria-hidden="true" />{kicker}</div>
          <h1 className="v2-title v2-home-title">{heading}</h1>
          <div className="v2-eyebrow" style={{ fontSize: 13 }}>{greeting(now)}、{profile.nickname}</div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="v2-round" aria-label={`今日は${now.getMonth() + 1}月${now.getDate()}日。記録を見る`} onClick={onOpenRecords}>{now.getDate()}</button>
          <button className="v2-round" aria-label="設定" onClick={onOpenSettings}><Icon name="menu" size={18} /></button>
        </div>
      </header>

      <section className="v2-card v2-week-card" aria-label="今週">
        <div className="v2-row-between" style={{ marginBottom: 4 }}>
          <div className="v2-card-title">今週</div>
          <div className="v2-sub"><CountUp value={done} from={0} ms={500} /> / {profile.frequency}回</div>
        </div>
        <ol className="v2-week">
          {week.map((d, i) => {
            const past = d.key < today
            return (
              <li key={d.key} style={{ '--i': i }}>
                {/* past days → that day's log in 記録; today and later → the order of what comes next */}
                <button className="v2-week-day" onClick={() => (past ? onOpenRecords() : setAheadOpen(true))}
                  aria-label={`${d.label}曜 ${d.date}日${d.trained ? '、トレーニングした' : d.isToday ? '、今日' : ''}。${past ? '記録を見る' : 'この先の予定を見る'}`}>
                  <span className="v2-week-label">{d.label}</span>
                  <Plate level={d.level} size={24} />
                  <span className={`v2-week-date${d.isToday ? ' today' : ''}`}>{d.date}</span>
                </button>
              </li>
            )
          })}
        </ol>
      </section>

      <section className="v2-card v2-card-hero" aria-label="今日のメニュー">
        <div className="v2-row-between" style={{ marginBottom: 4, gap: 8 }}>
          <div className="v2-card-title">今日のメニュー</div>
          {!mySet && (
            <div className="v2-seg" role="radiogroup" aria-label="今日かけられる時間">
              {MINUTE_OPTIONS.map(m => (
                <button key={m} role="radio" aria-checked={minutes === m} className={minutes === m ? 'on' : ''} onClick={() => chooseMinutes(m)}>{m}分</button>
              ))}
            </div>
          )}
        </div>
        <div className="v2-menu-source">
          {mySets.length > 0 ? (
            <button className="v2-select" style={{ marginTop: 0 }} onClick={() => setSourceOpen(true)} aria-haspopup="dialog"
              aria-label={`メニュー：${mySet ? mySet.name : 'おまかせ'}。タップして変える`}>
              <span>{mySet ? mySet.name : 'おまかせ'}</span><span aria-hidden="true">▾</span>
            </button>
          ) : <span className="v2-sub" style={{ fontSize: 14 }}>おまかせ</span>}
          <button className="v2-text-btn" style={{ padding: '8px 2px', fontSize: 14 }} onClick={onOpenMySets}>自分で組む</button>
        </div>

        {!mySet && menu.restDay ? (
          <div className="v2-rest">
            <div className="v2-rest-title">今日は休みにしよう</div>
            <div className="v2-sub">体の調子に合わせて、今日は回復を優先します。休むのもトレーニングのうち！</div>
          </div>
        ) : (
          <>
            <ul className="v2-menu">
              {queue.map(ex => (
                <li key={ex.exercise}>
                  <a className="v2-play" href={formVideoUrl(ex.exercise)} target="_blank" rel="noopener noreferrer" aria-label={`${ex.exercise}のフォーム動画を見る`}>
                    <PlayIcon />
                  </a>
                  <span className="v2-menu-name">{ex.exercise}</span>
                  <span className="v2-menu-load">{formatLoad(ex)}{(mySet || ex.ease) && <small> × {ex.sets}</small>}</span>
                </li>
              ))}
            </ul>
            {newToIt && (
              <div className="v2-ease">
                <div className="v2-seg v2-seg-wide" role="radiogroup" aria-label="はじめての種目のやり方">
                  <button role="radio" aria-checked={ease} className={ease ? 'on' : ''} onClick={() => setEase(true)}>慣らす（2セット）</button>
                  <button role="radio" aria-checked={!ease} className={!ease ? 'on' : ''} onClick={() => setEase(false)}>いつも通り</button>
                </div>
                <p className="v2-sub" style={{ marginTop: 6 }}>はじめての種目や久しぶりの種目は、筋肉痛が強く出やすいです。最初を軽くしておくと、次からがぐっと楽になります</p>
              </div>
            )}
            {!mySet && plan.justSteppedUp && (
              <p className="v2-sub v2-step-up">続けてきた成果が出てきたので、今週から1種目{plan.sets}セットに増やしています。少しずつ量を増やすと、伸びが止まりにくくなります</p>
            )}
            <button className="v2-primary v2-start" style={{ marginTop: 10 }} onClick={start} aria-label={trainedToday ? "もう一回はじめる" : "はじめる"}>
              {trainedToday ? 'START AGAIN' : 'START'}
            </button>
          </>
        )}
      </section>

      <button className="v2-card v2-condition" onClick={() => setConditionOpen(true)} aria-label={`体の調子：${conditionSummary(statusByGroup)}。タップして入力`}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, textAlign: 'left' }}>
          <div className="v2-card-title">体の調子</div>
          <div className="v2-sub">{conditionSummary(statusByGroup)}</div>
        </div>
        <div className="v2-dots" aria-hidden="true">
          {TRAINABLE.map(g => <span key={g} className={`v2-dot ${statusByGroup[g] ?? 'unset'}`} />)}
        </div>
      </button>

      <Sheet open={sourceOpen} title="今日のメニュー" onClose={() => setSourceOpen(false)}>
        <div className="v2-status-list" role="radiogroup" aria-label="今日のメニュー">
          {[{ id: 'auto', name: 'おまかせ', desc: title && !mySet ? `今日は${title}` : 'アプリが部位と重さを決めます' },
            ...mySets.map(x => ({ id: x.id, name: x.name, desc: x.items.map(i => i.exercise).join('・') }))].map(o => {
            const on = (mySet?.id ?? 'auto') === o.id
            return (
              <button key={o.id} role="radio" aria-checked={on} className={on ? 'on' : ''} onClick={() => { chooseSource(o.id); setSourceOpen(false) }}>
                <span style={{ minWidth: 0 }}><b>{o.name}</b><small className="v2-ellipsis">{o.desc}</small></span>
              </button>
            )
          })}
        </div>
        <button className="v2-text-btn" style={{ display: 'block', margin: '12px auto 0' }} onClick={() => { setSourceOpen(false); onOpenMySets() }}>マイセットを作る・直す</button>
      </Sheet>

      <Sheet open={aheadOpen} title="この先の予定" onClose={() => setAheadOpen(false)}>
        {aheadList ? (
          <>
            <ol className="v2-ahead">
              {aheadList.map((a, i) => (
                <li key={a.dayType + i}>
                  <span className="v2-ahead-no">{i === 0 ? (trainedToday ? '次の1回' : '今日') : `${i + 1}回目`}</span>
                  <div>
                    <b>{a.title}</b>
                    <small>{a.exercises.map(e => e.exercise).join('・')}</small>
                  </div>
                </li>
              ))}
            </ol>
            <p className="v2-fine" style={{ marginTop: 12 }}>
              {aheadList.length > 1 ? 'この順番でくり返します。' : '毎回このメニューです。'}曜日は決めていないので、休んだ日があっても、次に行った日に続きから出ます
            </p>
          </>
        ) : (
          <p className="v2-sub">「1日1部位」は、その日一番休めている部位を選ぶので、先の予定は決まっていません。設定の「メニューの分け方」で変えられます</p>
        )}
        <button className="v2-primary" style={{ marginTop: 16 }} onClick={() => setAheadOpen(false)}>閉じる</button>
      </Sheet>

      <Sheet open={!!checkGroups} title="今日の体の調子は？" onClose={() => setCheckGroups(null)}>
        <div className="v2-cond-grid">
          {(checkGroups ?? []).map(g => (
            <div key={g} className="v2-cond-row">
              <span className="v2-cond-name">{GROUP_JA[g]}</span>
              <div className="v2-seg v2-seg-wide" role="radiogroup" aria-label={`${GROUP_JA[g]}の調子`}>
                {STATUS.map(st => (
                  <button key={st.id} role="radio" aria-checked={answers[g] === st.id} className={answers[g] === st.id ? 'on' : ''}
                    onClick={() => answer(g, st.id)}>{st.label}</button>
                ))}
              </div>
            </div>
          ))}
        </div>
        <p className="v2-fine" style={{ marginTop: 12 }}>筋肉痛や痛みがあるときは、その部位を外したメニューに変えます</p>
        <button className="v2-primary" style={{ marginTop: 16 }} onClick={startAfterCheckin} disabled={!allAnswered}>
          {anyHurt ? 'メニューを見直す' : 'START'}
        </button>
      </Sheet>

      <Sheet open={conditionOpen} title="今日の体の調子" onClose={() => setConditionOpen(false)}>
        <div className="v2-cond-grid">
          {TRAINABLE.map(g => (
            <div key={g} className="v2-cond-row">
              <span className="v2-cond-name">{GROUP_JA[g]}</span>
              <div className="v2-seg v2-seg-wide" role="radiogroup" aria-label={`${GROUP_JA[g]}の調子`}>
                {STATUS.map(s => (
                  <button key={s.id} role="radio" aria-checked={statusByGroup[g] === s.id} className={statusByGroup[g] === s.id ? 'on' : ''}
                    onClick={() => upsertCheckin.mutate({ group: g, status: s.id, date: today })}>{s.label}</button>
                ))}
              </div>
            </div>
          ))}
        </div>
        <button className="v2-primary" style={{ marginTop: 16 }} onClick={() => setConditionOpen(false)}>閉じる</button>
      </Sheet>
    </>
  )
}

function doneTodayOf(records, today, exercise) {
  return records
    .filter(r => r.exercise === exercise && toLocalDateStr(new Date(r.date)) === today)
    .reverse() // records are newest-first
    .flatMap(r => Array.from({ length: r.sets || 1 }, () => ({ weight: r.weight, reps: r.reps })))
}

function trainedTodayOf(records, today) {
  return records.some(r => toLocalDateStr(new Date(r.date)) === today)
}

function conditionSummary(statusByGroup) {
  const pain = TRAINABLE.filter(g => statusByGroup[g] === 'pain')
  const sore = TRAINABLE.filter(g => statusByGroup[g] === 'sore')
  if (pain.length) return `${pain.map(g => GROUP_JA[g]).join('・')}に痛みあり`
  if (sore.length) return `${sore.map(g => GROUP_JA[g]).join('・')}に筋肉痛あり`
  if (!Object.keys(statusByGroup).length) return 'まだ入力していません'
  return 'いい感じ'
}
