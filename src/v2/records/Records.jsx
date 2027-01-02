import { Suspense, lazy, useMemo, useState } from 'react'
import { useDeleteWorkoutRecord, useUpdateWorkoutRecord, useWorkoutRecords } from '../../data/useWorkoutRecords'
import { useToast } from '../../components/Toast'
import { toLocalDateStr } from '../../lib/formatDate'
import { Icon } from '../icons'
import Plate from '../components/Plate'
import Sheet from '../components/Sheet'
import Wheel, { formatWeight, repOptions, setOptions, weightOptions } from '../components/Wheel'
import CountUp from '../components/CountUp'
import { WEEKDAYS, byDay, dayLabel, groupsOf, monthGrid, monthStats } from './recordsData'

// Charts (Chart.js, ~200 KB) load only when グラフ is opened, so app start stays light.
const GraphView = lazy(() => import('./Graphs'))

export default function Records() {
  const [view, setView] = useState('calendar')
  const now = new Date()
  const [ym, setYm] = useState({ y: now.getFullYear(), m: now.getMonth() })
  const move = (delta) => setYm(({ y, m }) => {
    const d = new Date(y, m + delta, 1)
    return { y: d.getFullYear(), m: d.getMonth() }
  })
  const isThisMonth = ym.y === now.getFullYear() && ym.m === now.getMonth()

  return (
    <>
      <header className="v2-header">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <div className="v2-eyebrow">記録</div>
          <h1 className="v2-title">{view === 'calendar' ? `${ym.m + 1}月` : 'グラフ'}</h1>
        </div>
        {view === 'calendar' && (
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="v2-round" aria-label="前の月" onClick={() => move(-1)}><Icon name="back" size={18} /></button>
            <button className="v2-round" aria-label="次の月" onClick={() => move(1)} disabled={isThisMonth} style={isThisMonth ? { opacity: 0.35 } : undefined}><Icon name="next" size={18} /></button>
          </div>
        )}
      </header>

      <div className="v2-seg v2-seg-wide v2-view-toggle" role="tablist" aria-label="表示の切り替え">
        <button role="tab" aria-selected={view === 'calendar'} className={view === 'calendar' ? 'on' : ''} onClick={() => setView('calendar')}>カレンダー</button>
        <button role="tab" aria-selected={view === 'graph'} className={view === 'graph' ? 'on' : ''} onClick={() => setView('graph')}>グラフ</button>
      </div>

      <div className="v2-enter" key={view === 'calendar' ? `c${ym.y}-${ym.m}` : 'g'}>
        {view === 'calendar' ? <CalendarView y={ym.y} m={ym.m} /> : <Suspense fallback={<GraphSkeleton />}><GraphView /></Suspense>}
      </div>
    </>
  )
}

/* ---------------- calendar ---------------- */

function CalendarView({ y, m }) {
  const { data: records } = useWorkoutRecords()
  const days = useMemo(() => byDay(records), [records])
  const cells = useMemo(() => monthGrid(y, m, days), [y, m, days])
  const stats = useMemo(() => monthStats(y, m, days), [y, m, days])
  const todayKey = toLocalDateStr(new Date())
  const [picked, setPicked] = useState(null)
  const [editing, setEditing] = useState(null)

  // Default: today if trained, else the latest trained day of the month.
  const monthKeys = cells.filter(c => c && days[c.key]).map(c => c.key)
  const selected = picked && cells.some(c => c?.key === picked) ? picked : (days[todayKey] && monthKeys.includes(todayKey) ? todayKey : monthKeys.at(-1))
  const rows = selected ? days[selected] || [] : []

  return (
    <>
      <section className="v2-card" aria-label={`${y}年${m + 1}月のカレンダー`}>
        <div className="v2-cal" role="grid">
          {WEEKDAYS.map(w => <div key={w} className="v2-cal-wd" aria-hidden="true">{w}</div>)}
          {cells.map((c, i) => c === null ? <div key={`b${i}`} /> : (
            <button key={c.key} style={{ '--i': i }} className={`v2-cal-day${c.key === selected ? ' on' : ''}`}
              onClick={() => setPicked(c.key)}
              aria-label={`${m + 1}月${c.date}日${days[c.key] ? '、トレーニングした日' : ''}`}
              aria-pressed={c.key === selected}>
              <Plate level={c.level === 'none' && c.key === todayKey ? 'today' : c.level} size={20} />
              <span className={c.key === todayKey ? 'today' : ''}>{c.date}</span>
            </button>
          ))}
        </div>
      </section>

      {selected ? (
        <section className="v2-card" aria-label={`${dayLabel(selected)}の記録`}>
          <div className="v2-row-between" style={{ marginBottom: 6 }}>
            <div>
              <div className="v2-card-title" style={{ fontSize: 16 }}>{dayLabel(selected)}</div>
              {rows.length > 0 && <div className="v2-sub">{groupsOf(rows)}</div>}
            </div>
          </div>
          {rows.length ? (
            <ul className="v2-menu v2-day-list">
              {/* One name per exercise; each different weight/reps/sets goes on its own line under it. */}
              {groupByExercise(rows).map(([name, items]) => (
                <li key={name}>
                  <span className="v2-menu-name">{name}</span>
                  <div className="v2-day-loads">
                    {items.map(r => (
                      <div key={r.id} className="v2-day-line">
                        <span className="v2-day-load">{r.weight > 0 ? `${r.weight}kg` : '自重'} × {r.reps}回 × {r.sets}セット</span>
                        <button className="v2-fix-btn" onClick={() => setEditing(r)} disabled={String(r.id).startsWith('pending-')}
                          aria-label={`${r.exercise} ${r.weight}kg ${r.reps}回 ${r.sets}セットを直す`}>直す</button>
                      </div>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          ) : <p className="v2-sub" style={{ padding: '8px 0' }}>この日の記録はありません</p>}
        </section>
      ) : (
        <div className="v2-placeholder">この月はまだ記録がありません。<br />最初の1回をやってみよう！</div>
      )}

      <div className="v2-card v2-month-count">
        <span>この月のトレーニング</span>
        <b><CountUp value={stats.sessions} from={0} /><small>回</small></b>
      </div>

      <EditSheet record={editing} onClose={() => setEditing(null)} />
    </>
  )
}

function groupByExercise(rows) {
  const map = new Map()
  for (const r of rows) map.set(r.exercise, [...(map.get(r.exercise) ?? []), r])
  return [...map]
}

function EditSheet({ record, onClose }) {
  const update = useUpdateWorkoutRecord()
  const remove = useDeleteWorkoutRecord()
  const { showToast } = useToast()
  const [draft, setDraft] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const [opened, setOpened] = useState(null)
  // Fresh draft each time the sheet opens (even for the same record again).
  if (record !== opened) {
    setOpened(record)
    if (record) setDraft({ id: record.id, exercise: record.exercise, weight: record.weight, reps: record.reps, sets: record.sets })
    setConfirmDelete(false)
  }
  // Dial choices are fixed per opening (an off-list value like 17.5 kg is slotted in).
  const opts = useMemo(() => (draft ? {
    weight: weightOptions(draft.weight), reps: repOptions(draft.reps), sets: setOptions(draft.sets),
  } : null), [opened]) // eslint-disable-line react-hooks/exhaustive-deps
  // The draft outlives `record` so the sheet still shows its content while sliding away.
  if (!draft) return null

  const set = (field, v) => setDraft(d => ({ ...d, [field]: v }))
  const save = async () => {
    try {
      await update.mutateAsync({ id: draft.id, weight: draft.weight, reps: draft.reps, sets: draft.sets })
      showToast('直しました')
      onClose()
    } catch {
      showToast('保存できませんでした。電波のいいところでもう一度試してみよう！')
    }
  }
  const del = async () => {
    try {
      await remove.mutateAsync(draft.id)
      showToast('消しました')
      onClose()
    } catch {
      showToast('消せませんでした。電波のいいところでもう一度試してみよう！')
    }
  }

  return (
    <Sheet open={!!record} title={draft.exercise} onClose={onClose}>
      <div className="v2-wheels">
        <Wheel label="重さ" options={opts.weight} value={draft.weight} format={formatWeight} unit="kg" onChange={v => set('weight', v)} />
        <Wheel label="回数" options={opts.reps} value={draft.reps} unit="回" onChange={v => set('reps', v)} />
        <Wheel label="セット" options={opts.sets} value={draft.sets} unit="セット" onChange={v => set('sets', v)} />
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'center', marginTop: 20 }}>
        <button className="v2-primary" onClick={save} disabled={update.isPending}>{update.isPending ? '保存中…' : '保存する'}</button>
        {confirmDelete ? (
          <button className="v2-outline v2-danger-outline" onClick={del} disabled={remove.isPending}>本当に消す</button>
        ) : (
          <button className="v2-text-btn" onClick={() => setConfirmDelete(true)}>この記録を消す</button>
        )}
      </div>
    </Sheet>
  )
}

function GraphSkeleton() {
  return (
    <>
      {[0, 1].map(k => (
        <div key={k} className="v2-skel-card" aria-hidden="true">
          <div className="v2-skel" style={{ width: 90, height: 18 }} />
          <div className="v2-skel" style={{ width: 140, height: 36 }} />
          <div className="v2-skel" style={{ height: 160 }} />
        </div>
      ))}
    </>
  )
}
