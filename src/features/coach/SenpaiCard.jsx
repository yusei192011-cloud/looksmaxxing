import { useLang } from '../../i18n/LangContext'
import { COACH, coachLine } from './coachContent'

export default function SenpaiCard({ sessions, frequency, streak, onOpen }) {
  const { t } = useLang()
  return (
    <div className="sec">
      <button className="senpai-card" onClick={onOpen}>
        <div className="senpai-avatar">{COACH.name.slice(0, 1)}</div>
        <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
          <div className="senpai-label">{t('coach_line_label')}</div>
          <div className="senpai-line">{coachLine({ sessions, frequency, streak })}</div>
          <div className="senpai-cta">{t('coach_open')} ›</div>
        </div>
      </button>
    </div>
  )
}
