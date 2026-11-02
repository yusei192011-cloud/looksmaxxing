import { lazy, Suspense, useState } from 'react'
import { useLang } from '../i18n/LangContext'
import LangSwitcher from '../components/LangSwitcher'
import HistoryPane from '../features/history/HistoryPane'
import MealPane from '../features/meal/MealPane'
import CoachPane from '../features/coach/CoachPane'
import HomePane from '../features/home/HomePane'
import RankBadge from '../features/rank/RankBadge'
import RankModal from '../features/rank/RankModal'
import { useGuidedSession } from '../features/workout/GuidedSession/useGuidedSession'
import GuidedSessionOverlay from '../features/workout/GuidedSession/GuidedSessionOverlay'
import { useOneTimeGestureSetup } from './useOneTimeGestureSetup'
import { useOutboxSync } from '../data/useOutboxSync'
import { IS_DEMO } from '../lib/demo'

// Chart.js is a large dependency only needed once the user actually opens
// the Progress tab — code-split it out of the main bundle.
const ProgressPane = lazy(() => import('../features/progress/ProgressPane'))

// Rank lives behind the header badge; the bar holds the daily loop:
// train, eat, ask the coach, look back.
const TOP_TABS = ['home', 'meal', 'coach', 'history', 'progress']

export default function AppShell() {
  const { t } = useLang()
  const [tab, setTab] = useState('home')
  const [rankModalOpen, setRankModalOpen] = useState(false)
  const guidedSession = useGuidedSession()
  const sessionActive = !!guidedSession.session
  useOneTimeGestureSetup()
  useOutboxSync()

  return (
    <>
      <div id="flash" />
      <div id="hdr">
        <div id="hdr-title">
          <div id="wo-dot" className={sessionActive ? 'on' : ''} />
          LOOKSMAXXING
        </div>
        <RankBadge onClick={() => setRankModalOpen(true)} />
        <LangSwitcher />
      </div>
      {IS_DEMO && <div className="demo-banner">{t('demo_banner')}</div>}

      <div id="tabs" role="tablist">
        {TOP_TABS.map(id => (
          <button
            key={id}
            id={`tb-${id}`}
            role="tab"
            aria-selected={tab === id}
            aria-controls={`pane-${id}`}
            className={`tb${tab === id ? ' on' : ''}`}
            disabled={sessionActive}
            onClick={() => setTab(id)}
          >
            {t(`tab_${id}`)}
          </button>
        ))}
      </div>

      {tab === 'home' && <HomePane onStartWorkout={guidedSession.start} onOpenCoach={() => setTab('coach')} />}
      {tab === 'meal' && <MealPane />}
      {tab === 'coach' && <CoachPane />}
      {tab === 'history' && <HistoryPane />}
      {tab === 'progress' && (
        <Suspense fallback={null}>
          <ProgressPane />
        </Suspense>
      )}

      <GuidedSessionOverlay guidedSession={guidedSession} />
      <RankModal open={rankModalOpen} onClose={() => setRankModalOpen(false)} />
    </>
  )
}
