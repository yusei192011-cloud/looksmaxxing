import { useState } from 'react'
import { useLang } from '../../i18n/LangContext'
import BottomSheet from '../../components/BottomSheet'
import StageCard from '../stage/StageCard'
import { stageProgress } from '../stage/stages'
import { COACH, coachLine } from '../coach/coachContent'
import WeeklyProgressGrid from './WeeklyProgressGrid'

// Home keeps only today's condition and menu in view; everything else sits
// one tap away behind these tiles.
export default function HomeShortcuts({ records, sessions, frequency, streak, volume, onOpenCoach }) {
  const { t } = useLang()
  const [sheet, setSheet] = useState(null)
  const stage = stageProgress(records)
  const close = () => setSheet(null)

  return (
    <div className="sec" style={{ paddingTop: 0 }}>
      <div className="home-shortcuts">
        <button className="home-shortcut" onClick={onOpenCoach}>
          <span className="home-shortcut-label">{COACH.name}</span>
          <span className="home-shortcut-value">{t('shortcut_ask')}</span>
        </button>
        <button className="home-shortcut" onClick={() => setSheet('stage')}>
          <span className="home-shortcut-label">{t('stage_path')}</span>
          <span className="home-shortcut-value">Stage {stage.current}<small> {stage.pct}%</small></span>
        </button>
        <button className="home-shortcut" onClick={() => setSheet('week')}>
          <span className="home-shortcut-label">{t('weekly_progress')}</span>
          <span className="home-shortcut-value">{sessions} / {frequency}<small>{t('u_times')}</small></span>
        </button>
      </div>

      <BottomSheet open={sheet === 'stage'} onClose={close}>
        <StageCard records={records} />
      </BottomSheet>
      <BottomSheet open={sheet === 'week'} onClose={close}>
        <WeeklyProgressGrid sessions={sessions} frequency={frequency} volume={volume} />
        <div className="sec">
          <div className="senpai-card static">
            <div className="senpai-avatar">{COACH.name.slice(0, 1)}</div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="senpai-label">{t('coach_line_label')}</div>
              <div className="senpai-line">{coachLine({ sessions, frequency, streak })}</div>
            </div>
          </div>
        </div>
      </BottomSheet>
    </div>
  )
}
