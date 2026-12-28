import { useMemo, useState } from 'react'
import { useWorkoutRecords } from '../../data/useWorkoutRecords'
import { useBodyWeightRecords, useInsertBodyWeightRecord } from '../../data/useBodyWeightRecords'
import { useToast } from '../../components/Toast'
import { toLocalDateStr } from '../../lib/formatDate'
import Sheet from '../components/Sheet'
import Stepper from '../components/Stepper'
import CountUp from '../components/CountUp'
import LineChart from './LineChart'
import { GROUP_JA, exerciseSeries, exercisesByUse } from './recordsData'

/* ---------------- graphs ---------------- */

// Body weight moves in 0.1 kg (hold the button to go fast).
const clampWeight = v => Math.max(30, Math.min(150, Math.round(v * 10) / 10))

export default function GraphView() {
  const { data: records } = useWorkoutRecords()
  const { data: weights } = useBodyWeightRecords()
  const exercises = useMemo(() => exercisesByUse(records), [records])
  const [picked, setPicked] = useState(null)
  const exercise = picked && exercises.includes(picked) ? picked : exercises[0]
  const series = useMemo(() => (exercise ? exerciseSeries(records, exercise) : null), [records, exercise])
  const [weightOpen, setWeightOpen] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(false)

  const weightPoints = useMemo(() => {
    const perDay = {}
    for (const w of weights) perDay[toLocalDateStr(new Date(w.date))] = w.weight // oldest → newest: last of the day wins
    return Object.keys(perDay).sort().map(k => ({ key: k, value: perDay[k] }))
  }, [weights])

  const unit = series?.bodyweight ? '回' : 'kg'
  const first = series?.points[0]?.value
  const last = series?.points.at(-1)?.value
  const wFirst = weightPoints[0]?.value
  const wLast = weightPoints.at(-1)?.value

  return (
    <>
      <section className="v2-card" aria-label="種目の伸び">
        <div className="v2-card-title">種目の伸び</div>
        {exercise ? (
          <>
            <button className="v2-select" onClick={() => setPickerOpen(true)} aria-haspopup="dialog" aria-label={`種目：${exercise}。タップして変える`}>
              <span>{exercise}</span><span aria-hidden="true">▾</span>
            </button>
            <Hero key={exercise} value={last} first={first} unit={unit} count={series.points.length} />
            <LineChart key={exercise} points={series.points} unit={unit} label={exercise} />
          </>
        ) : <p className="v2-sub" style={{ paddingTop: 8 }}>筋トレを記録すると、ここに伸びが出ます</p>}
      </section>

      <section className="v2-card" aria-label="体重">
        <div className="v2-row-between">
          <div className="v2-card-title">体重</div>
          <button className="v2-small-btn" onClick={() => setWeightOpen(true)}>記録する</button>
        </div>
        {weightPoints.length ? (
          <>
            <Hero value={wLast} first={wFirst} unit="kg" count={weightPoints.length} />
            <LineChart points={weightPoints} unit="kg" label="体重" />
          </>
        ) : <p className="v2-sub" style={{ paddingTop: 8 }}>週に1回、同じ時間に測るのがおすすめです</p>}
      </section>

      <ExercisePicker open={pickerOpen} records={records} exercises={exercises} current={exercise}
        onPick={(e) => { setPicked(e); setPickerOpen(false) }} onClose={() => setPickerOpen(false)} />
      <WeightSheet open={weightOpen} initial={wLast ?? 65} onClose={() => setWeightOpen(false)} />
    </>
  )
}

function WeightSheet({ open, initial, onClose }) {
  const insert = useInsertBodyWeightRecord()
  const { showToast } = useToast()
  const [value, setValue] = useState(initial)
  const [wasOpen, setWasOpen] = useState(false)
  if (open && !wasOpen) { setWasOpen(true); setValue(initial) }
  if (!open && wasOpen) setWasOpen(false)

  const save = async () => {
    try {
      await insert.mutateAsync(value)
      showToast('体重を記録しました')
      onClose()
    } catch {
      showToast('保存できませんでした。電波のいいところでもう一度試してみよう！')
    }
  }
  return (
    <Sheet open={open} title="今日の体重" onClose={onClose}>
      <Stepper label="体重" value={value} unit="kg" format={v => v.toFixed(1)}
        onMinus={() => setValue(v => clampWeight(v - 0.1))}
        onPlus={() => setValue(v => clampWeight(v + 0.1))} />
      <p className="v2-fine" style={{ marginTop: 10 }}>朝起きてトイレのあと、が一番ブレにくいです</p>
      <button className="v2-primary" style={{ marginTop: 16 }} onClick={save} disabled={insert.isPending}>{insert.isPending ? '保存中…' : '記録する'}</button>
    </Sheet>
  )
}

// Big "now" number with the change since the first record in a pill beside
// it, kept apart from the chart's axis labels so the two don't blur together.
function Hero({ value, first, unit, count }) {
  const diff = Math.round((value - first) * 10) / 10
  return (
    <div className="v2-hero">
      {/* counts from the first record up to now: the growth plays out */}
      <b><CountUp value={value} from={first} decimals={1} ms={900} /><small>{unit}</small></b>
      <span className="v2-delta">{count > 1 ? `最初から ${diff >= 0 ? '+' : ''}${diff}${unit}` : '1回目の記録'}</span>
    </div>
  )
}

// Lots of exercises: type to narrow (hiragana finds katakana names), or filter by body part.
const toKatakana = (t) => t.replace(/[\u3041-\u3096]/g, ch => String.fromCharCode(ch.charCodeAt(0) + 0x60))
const normalize = (t) => toKatakana(t.normalize('NFKC').toLowerCase()).replace(/[\s・ー-]/g, '')

function ExercisePicker({ open, records, exercises, current, onPick, onClose }) {
  const [group, setGroup] = useState('all')
  const [query, setQuery] = useState('')
  const info = useMemo(() => {
    const m = {}
    for (const r of records) {
      const e = (m[r.exercise] ||= { group: r.group || 'other', days: new Set() })
      e.days.add(toLocalDateStr(new Date(r.date)))
    }
    return m
  }, [records])
  const groups = ['chest', 'back', 'shoulder', 'arms', 'legs', 'abs', 'other'].filter(g => exercises.some(e => info[e]?.group === g))
  const q = normalize(query)
  const shown = exercises
    .filter(e => group === 'all' || info[e]?.group === group)
    .filter(e => !q || normalize(e).includes(q))
    // names that start with what was typed come first
    .sort((a, b) => (q ? Number(!normalize(a).startsWith(q)) - Number(!normalize(b).startsWith(q)) : 0))

  return (
    <Sheet open={open} title="種目をえらぶ" onClose={() => { setQuery(''); onClose() }} tall>
      <input className="v2-search" type="search" value={query} onChange={e => setQuery(e.target.value)}
        placeholder="種目名でさがす（例：べんち）" aria-label="種目名でさがす" enterKeyHint="search" autoComplete="off" />
      <div className="v2-filter-chips" role="radiogroup" aria-label="部位でしぼる">
        {['all', ...groups].map(g => (
          <button key={g} role="radio" aria-checked={group === g} className={group === g ? 'on' : ''} onClick={() => setGroup(g)}>
            {g === 'all' ? 'すべて' : GROUP_JA[g]}
          </button>
        ))}
      </div>
      <ul className="v2-ex-list v2-sheet-scroll" aria-live="polite">
        {shown.map(e => (
          <li key={e}>
            <button onClick={() => { setQuery(''); onPick(e) }} aria-current={e === current ? 'true' : undefined}>
              <span className="v2-menu-name"><Highlight text={e} query={query} /></span>
              <span className="v2-ex-status">{info[e]?.days.size ?? 0}回</span>
            </button>
          </li>
        ))}
        {shown.length === 0 && <li className="v2-sub" style={{ padding: '16px 4px' }}>「{query}」に合う種目はありません</li>}
      </ul>
    </Sheet>
  )
}

// Marks the typed part inside the name. Matching ignores kana type, so map back by position.
function Highlight({ text, query }) {
  const q = toKatakana(query.trim().normalize('NFKC').toLowerCase())
  if (!q) return text
  const at = toKatakana(text.normalize('NFKC').toLowerCase()).indexOf(q)
  if (at < 0) return text
  return <>{text.slice(0, at)}<mark>{text.slice(at, at + q.length)}</mark>{text.slice(at + q.length)}</>
}
