import { useMemo, useState } from 'react'
import { useWorkoutRecords } from '../../data/useWorkoutRecords'
import { useConditionCheckins, useUpsertConditionCheckin } from '../../data/useConditionCheckins'
import { generateDailyMenu } from '../../features/home/generateDailyMenu'
import { getPlan } from '../../features/home/menuPlan'
import { sessionsThisWeek } from '../../features/home/weeklyStats'
import { GROUPS } from '../../features/workout/groups'
import { todayLocalDate } from '../../lib/formatDate'
import { Icon, PlayIcon } from '../icons'
import Plate from '../components/Plate'
import Sheet from '../components/Sheet'
import CountUp from '../components/CountUp'
import { useToast } from '../../components/Toast'
import {
  MINUTE_OPTIONS, buildWeek, exerciseCountFor, formVideoUrl, formatLoad, greeting, loadMinutes, loadSplit, saveMinutes,
} from './homeData'

const GROUP_JA = Object.fromEntries(GROUPS.map(g => [g.id, g.name.ja]))
const TRAINABLE = GROUPS.filter(g => g.id !== 'other').map(g => g.id)
const STATUS = [
  { id: 'good', label: '良好', desc: 'いつも通り動ける' },
  { id: 'normal', label: 'ふつう', desc: '可もなく不可もなく' },
  { id: 'sore', label: '筋肉痛', desc: '張りはあるけど動かせる' },
  { id: 'pain', label: '痛い', desc: 'いつもと違う痛み・違和感' },
]

export default function Home({ profile, onStart, onOpenRecords, onOpenSettings }) {
  const { data: records } = useWorkoutRecords()
  const { data: checkins } = useConditionCheckins()
  const upsertCheckin = useUpsertConditionCheckin()
  const [minutes, setMinutes] = useState(loadMinutes)
  const [checkGroups, setCheckGroups] = useState(null) // body parts asked about before starting
  const [answers, setAnswers] = useState({})
  const [split] = useState(loadSplit)
  const { showToast } = useToast()
  const [conditionOpen, setConditionOpen] = useState(false)
  const today = todayLocalDate()
  const now = new Date()

  const statusByGroup = useMemo(
    () => Object.fromEntries(checkins.filter(c => c.date === today).map(c => [c.group, c.status])),
    [checkins, today],
  )
  const checkinsToday = useMemo(() => checkins.filter(c => c.date === today), [checkins, today])
  const menu = useMemo(() => {
    const plan = getPlan(profile)
    return generateDailyMenu({
      records, frequency: profile.frequency, lang: 'ja', checkinsToday, profile,
      exerciseCount: exerciseCountFor(minutes, plan.exercises), split,
    })
  }, [records, profile, checkinsToday, minutes, split])
  const week = useMemo(() => buildWeek(records, now), [records]) // eslint-disable-line react-hooks/exhaustive-deps
  const done = sessionsThisWeek(records)
  const trainedToday = week.find(d => d.isToday)?.trained

  const chooseMinutes = (m) => { setMinutes(m); saveMinutes(m) }

  const start = () => {
    if (!menu.exercises.length) return
    const missing = menu.groups.filter(g => !statusByGroup[g])
    if (missing.length) { setAnswers({}); setCheckGroups(missing); return }
    onStart(menu.exercises)
  }
  const answer = (group, status) => {
    setAnswers(a => ({ ...a, [group]: status }))
    upsertCheckin.mutate({ group, status, date: today })
  }
  const allAnswered = checkGroups?.every(g => answers[g])
  const anyHurt = checkGroups?.some(g => answers[g] === 'sore' || answers[g] === 'pain')
  const startAfterCheckin = () => {
    setCheckGroups(null)
    // sore/pain: the menu regenerates without that body part; let them see it first.
    if (anyHurt) { showToast('メニューを組み直しました。確かめてからはじめてみよう！'); return }
    onStart(menu.exercises)
  }

  const title = menu.restDay ? '休みの日' : (menu.title ?? `${GROUP_JA[menu.targetGroup]}の日`)

  return (
    <>
      <header className="v2-header">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
          <div className="v2-eyebrow">{greeting(now)}、{profile.nickname}</div>
          <h1 className="v2-title">{title}</h1>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="v2-round" aria-label={`今日は${now.getMonth() + 1}月${now.getDate()}日。記録を見る`} onClick={onOpenRecords}>{now.getDate()}</button>
          <button className="v2-round" aria-label="設定" onClick={onOpenSettings}><Icon name="menu" size={18} /></button>
        </div>
      </header>

      <section className="v2-card" style={{ padding: '14px 18px 12px' }} aria-label="今週">
        <div className="v2-row-between" style={{ marginBottom: 12 }}>
          <div className="v2-card-title">今週</div>
          <div className="v2-sub"><CountUp value={done} from={0} ms={500} /> / {profile.frequency}回</div>
        </div>
        <ol className="v2-week">
          {week.map((d, i) => (
            <li key={d.key} style={{ '--i': i }} aria-label={`${d.label}曜 ${d.date}日 ${d.trained ? 'トレーニングした' : d.isToday ? '今日' : ''}`}>
              <span className="v2-week-label">{d.label}</span>
              <Plate level={d.level} />
              <span className={`v2-week-date${d.isToday ? ' today' : ''}`}>{d.date}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="v2-card" aria-label="今日のメニュー">
        <div className="v2-row-between" style={{ marginBottom: 8, gap: 8 }}>
          <div className="v2-card-title">今日のメニュー</div>
          <div className="v2-seg" role="radiogroup" aria-label="今日かけられる時間">
            {MINUTE_OPTIONS.map(m => (
              <button key={m} role="radio" aria-checked={minutes === m} className={minutes === m ? 'on' : ''} onClick={() => chooseMinutes(m)}>{m}分</button>
            ))}
          </div>
        </div>

        {menu.restDay ? (
          <div className="v2-rest">
            <div className="v2-rest-title">今日は休みにしよう</div>
            <div className="v2-sub">体の調子に合わせて、今日は回復を優先します。休むのもトレーニングのうち！</div>
          </div>
        ) : (
          <>
            <ul className="v2-menu">
              {menu.exercises.map(ex => (
                <li key={ex.exercise}>
                  <a className="v2-play" href={formVideoUrl(ex.exercise)} target="_blank" rel="noopener noreferrer" aria-label={`${ex.exercise}のフォーム動画を見る`}>
                    <PlayIcon />
                  </a>
                  <span className="v2-menu-name">{ex.exercise}</span>
                  <span className="v2-menu-load">{formatLoad(ex)}</span>
                </li>
              ))}
            </ul>
            <button className="v2-primary" style={{ marginTop: 10 }} onClick={start}>
              {trainedToday ? 'もう一回はじめる' : 'はじめる'}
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
          {anyHurt ? 'メニューを見直す' : 'はじめる'}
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

function conditionSummary(statusByGroup) {
  const pain = TRAINABLE.filter(g => statusByGroup[g] === 'pain')
  const sore = TRAINABLE.filter(g => statusByGroup[g] === 'sore')
  if (pain.length) return `${pain.map(g => GROUP_JA[g]).join('・')}に痛みあり`
  if (sore.length) return `${sore.map(g => GROUP_JA[g]).join('・')}に筋肉痛あり`
  if (!Object.keys(statusByGroup).length) return 'まだ入力していません'
  return 'いい感じ'
}
