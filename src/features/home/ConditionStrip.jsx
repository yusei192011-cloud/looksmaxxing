import { useState } from 'react'
import { useLang } from '../../i18n/LangContext'
import { GROUPS, groupName } from '../workout/groups'
import { useConditionCheckins, useUpsertConditionCheckin } from '../../data/useConditionCheckins'
import { todayLocalDate } from '../../lib/formatDate'
import PreWorkoutCheckinModal from './PreWorkoutCheckinModal'

const TRAINABLE_GROUPS = GROUPS.filter(g => g.id !== 'other').map(g => g.id)

// Today's condition per body part, exactly as the user reported it (via the
// pre-workout check-in or by tapping a cell here) — no time-based guessing.
// Compact grid at the top of Home so it's visible without scrolling.
export default function ConditionStrip() {
  const { t, lang } = useLang()
  const { data: checkins } = useConditionCheckins()
  const upsertCheckin = useUpsertConditionCheckin()
  const [editGroup, setEditGroup] = useState(null)
  const today = todayLocalDate()
  const statusByGroup = Object.fromEntries(checkins.filter(c => c.date === today).map(c => [c.group, c.status]))

  const handleSelect = (status) => {
    upsertCheckin.mutate({ group: editGroup, status, date: today })
    setEditGroup(null)
  }

  return (
    <div className="sec" style={{ paddingTop: 0 }}>
      <div className="cond-strip-head">
        <span className="sec-ttl" style={{ marginBottom: 0 }}>{t('condition_today')}</span>
        <span className="cond-strip-hint">{t('condition_tap_hint')}</span>
      </div>
      <div className="cond-strip">
        {TRAINABLE_GROUPS.map(group => {
          const status = statusByGroup[group]
          return (
            <button key={group} className={`cond-cell ${status ?? 'unset'}`} onClick={() => setEditGroup(group)}>
              <span className="cond-cell-name">{groupName(group, lang)}</span>
              <span className="cond-cell-status">{status ? t(`cond_short_${status}`) : t('cond_unset')}</span>
            </button>
          )
        })}
      </div>
      <PreWorkoutCheckinModal
        open={editGroup !== null}
        onSelect={handleSelect}
        onClose={() => setEditGroup(null)}
      />
    </div>
  )
}
