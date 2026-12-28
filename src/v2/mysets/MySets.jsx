import { useMemo, useState } from 'react'
import { useWorkoutRecords } from '../../data/useWorkoutRecords'
import { useToast } from '../../components/Toast'
import { GROUPS, GROUP_EX } from '../../features/workout/groups'
import { getPlan, nextTarget } from '../../features/home/menuPlan'
import { Icon } from '../icons'
import Sheet from '../components/Sheet'
import { Highlight, searchExercises } from '../components/exerciseSearch'
import { weightStep } from '../session/sessionState'
import { chooseSource, deleteMySet, newSetId, saveMySet, useMySets } from './mySetsStore'

const GROUP_JA = Object.fromEntries(GROUPS.map(g => [g.id, g.name.ja]))
const PICK_GROUPS = ['chest', 'back', 'shoulder', 'arms', 'legs', 'abs']
const MAX_ITEMS = 10

// マイセット: a list of the user's menus → editor. Opened from 「自分で組む」 on Home.
export default function MySets({ profile, onBack }) {
  const { sets, source } = useMySets()
  const [editing, setEditing] = useState(null) // a set draft, or null for the list

  if (editing) {
    return <Editor key={editing.id} initial={editing} profile={profile} onDone={() => setEditing(null)} />
  }

  return (
    <div className="v2-screen v2-push-in" style={{ paddingBottom: 40 }}>
      <header className="v2-header" style={{ alignItems: 'center' }}>
        <button className="v2-round" aria-label="ホームに戻る" onClick={onBack}><Icon name="back" size={18} /></button>
        <h1 className="v2-q" style={{ margin: 0, flex: 1 }}>マイセット</h1>
      </header>
      <p className="v2-sub" style={{ margin: '8px 20px 0' }}>種目・重さ・回数を自分で決めたメニューです。ホームの「今日のメニュー」で選べます</p>

      <div className="v2-enter">
        {sets.map(set => (
          <button key={set.id} className="v2-card v2-myset-card" onClick={() => setEditing(set)}>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div className="v2-card-title">{set.name}{source === set.id && <span className="v2-tag">使用中</span>}</div>
              <div className="v2-sub v2-ellipsis">{set.items.map(i => i.exercise).join('・') || '種目がまだありません'}</div>
            </div>
            <Icon name="next" size={16} />
          </button>
        ))}
        <div style={{ margin: '16px 16px 0' }}>
          <button className="v2-primary" onClick={() => setEditing({ id: newSetId(), name: '', items: [], isNew: true })}>＋ 新しく作る</button>
        </div>
      </div>
    </div>
  )
}

function Editor({ initial, profile, onDone }) {
  const { data: records } = useWorkoutRecords()
  const { showToast } = useToast()
  const [name, setName] = useState(initial.name)
  const [items, setItems] = useState(initial.items)
  const [pickOpen, setPickOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const plan = useMemo(() => getPlan(profile), [profile])

  const update = (i, patch) => setItems(list => list.map((it, k) => (k === i ? { ...it, ...patch } : it)))
  const move = (i, d) => setItems(list => {
    const next = [...list]
    const j = i + d
    if (j < 0 || j >= next.length) return list
    ;[next[i], next[j]] = [next[j], next[i]]
    return next
  })
  const remove = (i) => setItems(list => list.filter((_, k) => k !== i))
  // Start from what the app would suggest (last record → next target), then the user adjusts.
  const add = (exercise, group) => {
    const t = nextTarget({ exercise, group, records, plan })
    setItems(list => [...list, { exercise, group, weight: t.weight, reps: t.reps, sets: t.sets }])
    setPickOpen(false)
  }

  const trimmed = name.trim()
  const canSave = trimmed && items.length > 0
  const save = (use) => {
    saveMySet({ id: initial.id, name: trimmed, items })
    if (use) chooseSource(initial.id)
    showToast(use ? `「${trimmed}」を今日のメニューにしました` : '保存しました')
    onDone()
  }
  const del = () => {
    deleteMySet(initial.id)
    showToast('消しました')
    onDone()
  }

  return (
    <div className="v2-screen v2-push-in" style={{ paddingBottom: 40 }}>
      <header className="v2-header" style={{ alignItems: 'center' }}>
        <button className="v2-round" aria-label="保存せずに戻る" onClick={onDone}><Icon name="back" size={18} /></button>
        <h1 className="v2-q" style={{ margin: 0, flex: 1 }}>{initial.isNew ? '新しいマイセット' : 'マイセットを直す'}</h1>
      </header>

      <section className="v2-card">
        <label className="v2-field-label" style={{ marginTop: 0, display: 'block' }} htmlFor="myset-name">名前</label>
        <input id="myset-name" className="v2-input" value={name} maxLength={20} onChange={e => setName(e.target.value)} placeholder="例：胸の日・腕を追い込む日" />
      </section>

      {items.map((it, i) => (
        <section key={`${it.exercise}-${i}`} className="v2-card v2-myset-item" aria-label={`${i + 1}番目：${it.exercise}`}>
          <div className="v2-row-between" style={{ gap: 8 }}>
            <div style={{ minWidth: 0 }}>
              <div className="v2-sub" style={{ fontSize: 13 }}>{i + 1}番目・{GROUP_JA[it.group] ?? 'その他'}</div>
              <div className="v2-card-title v2-ellipsis">{it.exercise}</div>
            </div>
            <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
              <button className="v2-fix-btn" onClick={() => move(i, -1)} disabled={i === 0} aria-label="上へ">↑</button>
              <button className="v2-fix-btn" onClick={() => move(i, 1)} disabled={i === items.length - 1} aria-label="下へ">↓</button>
              <button className="v2-fix-btn" onClick={() => remove(i)} aria-label={`${it.exercise}を外す`}>外す</button>
            </div>
          </div>
          <div className="v2-myset-steppers">
            <Mini label="重さ" value={it.weight > 0 ? it.weight : '自重'} unit={it.weight > 0 ? 'kg' : ''}
              onMinus={() => update(i, { weight: Math.max(0, Math.round((it.weight - weightStep(it.weight - 0.01)) * 4) / 4) })}
              onPlus={() => update(i, { weight: Math.round((it.weight + weightStep(it.weight)) * 4) / 4 })} />
            <Mini label="回数" value={it.reps} unit="回" onMinus={() => update(i, { reps: Math.max(1, it.reps - 1) })} onPlus={() => update(i, { reps: Math.min(100, it.reps + 1) })} />
            <Mini label="セット" value={it.sets} unit="セット" onMinus={() => update(i, { sets: Math.max(1, it.sets - 1) })} onPlus={() => update(i, { sets: Math.min(10, it.sets + 1) })} />
          </div>
        </section>
      ))}

      <div style={{ margin: '12px 16px 0' }}>
        {items.length < MAX_ITEMS
          ? <button className="v2-outline" onClick={() => setPickOpen(true)}>＋ 種目を足す</button>
          : <p className="v2-fine" style={{ textAlign: 'center' }}>1つのマイセットは{MAX_ITEMS}種目までです</p>}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'center', margin: '24px 16px 0' }}>
        <button className="v2-primary" onClick={() => save(true)} disabled={!canSave}>保存して今日のメニューにする</button>
        <button className="v2-outline" onClick={() => save(false)} disabled={!canSave}>保存だけする</button>
        {!canSave && <p className="v2-fine">{!trimmed ? '名前を入れてください' : '種目を1つ以上足してください'}</p>}
        {!initial.isNew && (confirmDelete
          ? <button className="v2-outline v2-danger-outline" onClick={del}>本当に消す</button>
          : <button className="v2-text-btn" onClick={() => setConfirmDelete(true)}>このマイセットを消す</button>)}
      </div>

      <AddExerciseSheet open={pickOpen} records={records} taken={items.map(i => i.exercise)} onPick={add} onClose={() => setPickOpen(false)} />
    </div>
  )
}

function Mini({ label, value, unit, onMinus, onPlus }) {
  return (
    <div className="v2-mini-stepper v2-mini-sm" role="group" aria-label={label}>
      <button aria-label={`${label}を減らす`} onClick={onMinus}>−</button>
      <div aria-live="polite"><b>{value}</b><small>{unit}</small></div>
      <button aria-label={`${label}を増やす`} onClick={onPlus}>＋</button>
    </div>
  )
}

// Every exercise the app knows, plus ones this person has logged before.
function AddExerciseSheet({ open, records, taken, onPick, onClose }) {
  const [group, setGroup] = useState('chest')
  const [query, setQuery] = useState('')
  const all = useMemo(() => {
    const m = new Map()
    for (const g of PICK_GROUPS) for (const e of GROUP_EX[g].ja) m.set(e, g)
    for (const r of records) if (!m.has(r.exercise)) m.set(r.exercise, r.group || 'other')
    return m
  }, [records])
  // Typing searches every body part; otherwise show the chosen one.
  const names = query.trim() ? [...all.keys()] : [...all.keys()].filter(e => all.get(e) === group)
  const shown = searchExercises(names, query)
  const close = () => { setQuery(''); onClose() }

  return (
    <Sheet open={open} title="種目を足す" onClose={close} tall>
      <input className="v2-search" type="search" value={query} onChange={e => setQuery(e.target.value)}
        placeholder="種目名でさがす（例：かーる）" aria-label="種目名でさがす" enterKeyHint="search" autoComplete="off" />
      {!query.trim() && (
        <div className="v2-filter-chips" role="radiogroup" aria-label="部位">
          {PICK_GROUPS.map(g => (
            <button key={g} role="radio" aria-checked={group === g} className={group === g ? 'on' : ''} onClick={() => setGroup(g)}>{GROUP_JA[g]}</button>
          ))}
        </div>
      )}
      <ul className="v2-ex-list v2-sheet-scroll">
        {shown.map(e => (
          <li key={e}>
            <button onClick={() => { setQuery(''); onPick(e, all.get(e)) }} disabled={taken.includes(e)}>
              <span className="v2-menu-name"><Highlight text={e} query={query} /></span>
              <span className="v2-ex-status">{taken.includes(e) ? '追加ずみ' : GROUP_JA[all.get(e)] ?? ''}</span>
            </button>
          </li>
        ))}
        {shown.length === 0 && <li className="v2-sub" style={{ padding: '16px 4px' }}>「{query}」に合う種目はありません</li>}
      </ul>
    </Sheet>
  )
}
