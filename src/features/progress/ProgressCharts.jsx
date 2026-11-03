import { useState } from 'react'
import { useLang } from '../../i18n/LangContext'
import WorkoutProgressChart from './WorkoutProgressChart'
import WeightProgressChart from './WeightProgressChart'
import BodyWeightEntryModal from './BodyWeightEntryModal'

export default function ProgressCharts() {
  const { t } = useLang()
  const [section, setSection] = useState('workout')
  const [weightModalOpen, setWeightModalOpen] = useState(false)

  return (
    <div>
      <div className="prog-tabs" style={{ margin: '12px 16px 0' }}>
        <button className={`ptb${section === 'workout' ? ' on' : ''}`} onClick={() => setSection('workout')}>{t('hf_workout')}</button>
        <button className={`ptb sl${section === 'weight' ? ' on' : ''}`} onClick={() => setSection('weight')}>{t('hf_weight')}</button>
      </div>
      {section === 'workout' ? (
        <WorkoutProgressChart />
      ) : (
        <>
          <div className="sec" style={{ paddingBottom: 0 }}>
            <button className="btn btn-sec" onClick={() => setWeightModalOpen(true)}>{t('add_weight_record')}</button>
          </div>
          <WeightProgressChart />
        </>
      )}
      <BodyWeightEntryModal open={weightModalOpen} onClose={() => setWeightModalOpen(false)} />
    </div>
  )
}
