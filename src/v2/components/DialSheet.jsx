import { useMemo, useState } from 'react'
import Sheet from './Sheet'
import Wheel, { formatWeight, repOptions, setOptions, weightOptions } from './Wheel'

// Weight · reps · sets on dials, side by side. 決定 applies them.
// fields: which dials to show (the session only needs weight and reps).
export default function DialSheet({ item, onSave, onClose, title, fields = ['weight', 'reps', 'sets'] }) {
  const [draft, setDraft] = useState(null)
  const [opened, setOpened] = useState(null)
  if (item !== opened) {
    setOpened(item)
    if (item) setDraft({ exercise: item.exercise, weight: item.weight, reps: item.reps, sets: item.sets })
  }
  const opts = useMemo(() => (draft ? {
    weight: weightOptions(draft.weight), reps: repOptions(draft.reps), sets: setOptions(draft.sets),
  } : null), [opened]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!draft) return null
  const set = (k) => (v) => setDraft(d => ({ ...d, [k]: v }))
  const DIALS = {
    weight: <Wheel key="w" label="重さ" options={opts.weight} value={draft.weight} format={formatWeight} unit="kg" onChange={set('weight')} />,
    reps: <Wheel key="r" label="回数" options={opts.reps} value={draft.reps} unit="回" onChange={set('reps')} />,
    sets: <Wheel key="s" label="セット" options={opts.sets} value={draft.sets} unit="セット" onChange={set('sets')} />,
  }
  return (
    <Sheet open={!!item} title={title ?? draft.exercise} onClose={onClose}>
      <div className="v2-wheels">{fields.map(f => DIALS[f])}</div>
      <p className="v2-fine" style={{ marginTop: 10, textAlign: 'center' }}>指で弾くと勢いよく回ります</p>
      <button className="v2-primary" style={{ marginTop: 14 }} onClick={() => onSave({ weight: draft.weight, reps: draft.reps, sets: draft.sets })}>決定</button>
    </Sheet>
  )
}
