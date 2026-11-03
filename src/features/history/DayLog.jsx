import { useLang } from '../../i18n/LangContext'
import { toLocalDateStr } from '../../lib/formatDate'
import { groupName } from '../workout/groups'

// Workout history as one card per training day: the date, the parts trained,
// and each exercise's weight x reps x sets. Body weight lives on the graph view.
export function groupByDay(records) {
  const days = new Map()
  for (const r of [...records].sort((a, b) => new Date(b.date) - new Date(a.date))) {
    const key = toLocalDateStr(new Date(r.date))
    if (!days.has(key)) days.set(key, [])
    days.get(key).push(r)
  }
  return [...days.entries()].map(([date, items]) => ({ date, items: items.reverse() }))
}

export default function DayLog({ days, onDelete }) {
  const { t, lang } = useLang()
  const locale = lang === 'ja' ? 'ja-JP' : lang

  if (days.length === 0) {
    return (
      <div className="empty">
        <div className="empty-ic"><img src="muscle_body.png" alt="" style={{ width: 60, height: 60, objectFit: 'contain', opacity: 0.5 }} /></div>
        {t('empty')}
      </div>
    )
  }

  return days.map(({ date, items }) => {
    const [y, m, d] = date.split('-').map(Number)
    const label = new Date(y, m - 1, d).toLocaleDateString(locale, { month: 'long', day: 'numeric', weekday: 'short' })
    const groups = [...new Set(items.map(r => r.group || 'other'))].filter(g => g !== 'other')
    return (
      <div className="day-card" id={`day-${date}`} key={date}>
        <div className="day-head">
          <span className="day-date">{label}</span>
          <span className="day-groups">{groups.map(g => groupName(g, lang)).join('・')}</span>
        </div>
        {items.map(r => (
          <div className="day-row" key={r.id}>
            <span className="day-ex">{r.exercise}</span>
            <span className="day-detail">
              {r.weight > 0 ? `${r.weight}kg` : t('bodyweight_label')} × {r.reps}{t('u_reps')} × {r.sets}{t('u_sets')}
            </span>
            <button className="day-del" onClick={() => onDelete(r.id)} aria-label="Delete record">✕</button>
          </div>
        ))}
      </div>
    )
  })
}
