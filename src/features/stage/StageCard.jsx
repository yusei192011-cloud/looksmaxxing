import { useLang } from '../../i18n/LangContext'
import { STAGES, stageProgress } from './stages'

export default function StageCard({ records }) {
  const { t } = useLang()
  const progress = stageProgress(records)

  return (
    <div className="sec">
      <div className="home-menu-card">
        <div className="home-menu-label">{t('stage_path')}</div>
        <div className="stage-list">
          {STAGES.map(stage => {
            const state = stage.id < progress.current ? 'done' : stage.id === progress.current ? 'now' : 'locked'
            return (
              <div className={`stage-row ${state}`} key={stage.id}>
                <div className="stage-dot">{state === 'locked' ? '🔒' : stage.id}</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="stage-name">Stage {stage.id}：{stage.name}</div>
                  <div className="stage-items">{stage.items}</div>
                  {state === 'now' && stage.id === 1 && (
                    <>
                      <div className="stage-bar"><div className="stage-bar-fill" style={{ width: `${progress.pct}%` }} /></div>
                      <div className="stage-meta">
                        <span>{progress.days} / {progress.goalDays}{t('stage_days')}</span>
                        <span>{t('stage_remaining_prefix')}{progress.remaining}{t('stage_remaining_suffix')}</span>
                      </div>
                      <div className="stage-goal">{stage.goal}</div>
                    </>
                  )}
                  {state === 'locked' && <div className="stage-lock-note">{t('stage_locked_note')}</div>}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
