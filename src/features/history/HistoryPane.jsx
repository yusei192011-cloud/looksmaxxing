import { lazy, Suspense, useMemo, useState } from 'react'
import { useLang } from '../../i18n/LangContext'
import { useWorkoutRecords, useDeleteWorkoutRecord } from '../../data/useWorkoutRecords'
import CalendarView from './CalendarView'
import DayLog, { groupByDay } from './DayLog'

// Chart.js is a large dependency only needed once the graph view is opened —
// code-split it out of the main bundle.
const ProgressCharts = lazy(() => import('../progress/ProgressCharts'))

// Records and progress in one tab: what you did (calendar + per-day log) and
// how it's trending (charts).
export default function HistoryPane() {
  const { t } = useLang()
  const [view, setView] = useState('log')
  const { data: workoutRecords } = useWorkoutRecords()
  const deleteWorkout = useDeleteWorkoutRecord()
  const days = useMemo(() => groupByDay(workoutRecords), [workoutRecords])

  const jumpToDay = (date) => {
    document.getElementById(`day-${date}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div id="pane-history" className="pane on" role="tabpanel">
      <div className="sec" style={{ paddingBottom: 0 }}>
        <div className="htype-row">
          <button className={`htb${view === 'log' ? ' on' : ''}`} onClick={() => setView('log')}>{t('hist_view_log')}</button>
          <button className={`htb${view === 'graph' ? ' on' : ''}`} onClick={() => setView('graph')}>{t('hist_view_graph')}</button>
        </div>
      </div>
      {view === 'log' ? (
        <>
          <div className="sec">
            <CalendarView records={workoutRecords} onSelectDay={jumpToDay} />
          </div>
          <div className="sec">
            <DayLog days={days} onDelete={(id) => deleteWorkout.mutate(id)} />
          </div>
        </>
      ) : (
        <Suspense fallback={null}>
          <ProgressCharts />
        </Suspense>
      )}
    </div>
  )
}
