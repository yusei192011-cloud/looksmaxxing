import { useEffect, useState } from 'react'
import { useLang } from '../../i18n/LangContext'
import { useUserProfile } from '../../data/useUserProfile'
import { useBodyWeightRecords } from '../../data/useBodyWeightRecords'
import { todayLocalDate } from '../../lib/formatDate'
import { storageKey } from '../../lib/demo'
import { COACH } from '../coach/coachContent'
import { COACH_MEAL_TIP, SAMPLE_MEALS, dailyTargets } from './mealPlan'

const EATEN_KEY = storageKey('lm_meal_eaten_v1')

// Which sample meals were ticked off today; resets on a new day.
function loadEaten(today) {
  try {
    const saved = JSON.parse(localStorage.getItem(EATEN_KEY) || 'null')
    return saved?.date === today ? saved.ids : []
  } catch { return [] }
}

export default function MealPane() {
  const { t } = useLang()
  const { data: profile } = useUserProfile()
  const { data: bodyWeights } = useBodyWeightRecords()
  const today = todayLocalDate()
  const [eaten, setEaten] = useState(() => loadEaten(today))

  useEffect(() => {
    try { localStorage.setItem(EATEN_KEY, JSON.stringify({ date: today, ids: eaten })) } catch { /* in-memory only */ }
  }, [eaten, today])

  const weight = bodyWeights.at(-1)?.weight ?? profile?.weight_kg ?? 65
  const target = dailyTargets(weight, profile?.goal)
  const meals = SAMPLE_MEALS[target.menu]
  const eatenProtein = meals.filter(m => eaten.includes(m.id)).reduce((s, m) => s + m.protein, 0)
  const proteinPct = Math.min(100, Math.round(eatenProtein / target.protein * 100))

  const toggle = (id) => setEaten(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])

  const macros = [
    { key: 'p', label: t('meal_protein'), grams: target.protein, kcal: target.protein * 4 },
    { key: 'f', label: t('meal_fat'), grams: target.fat, kcal: target.fat * 9 },
    { key: 'c', label: t('meal_carbs'), grams: target.carbs, kcal: target.carbs * 4 },
  ]

  return (
    <div id="pane-meal" className="pane on" role="tabpanel">
      <div className="sec">
        <div className="home-menu-card">
          <div className="home-menu-label">{t('meal_target_label')}</div>
          <div className="meal-kcal">{target.kcal.toLocaleString()}<span>kcal</span></div>
          <div className="meal-basis">{t('meal_basis_prefix')}{weight}kg{t('meal_basis_suffix')}</div>
          <div className="meal-macro-bar">
            {macros.map(m => (
              <div key={m.key} className={`meal-macro-seg ${m.key}`} style={{ flex: m.kcal }} />
            ))}
          </div>
          <div className="meal-macros">
            {macros.map(m => (
              <div key={m.key} className="meal-macro">
                <span className={`meal-macro-dot ${m.key}`} />
                <span className="meal-macro-name">{m.label}</span>
                <span className="meal-macro-g">{m.grams}g</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="sec">
        <div className="home-menu-card">
          <div className="home-menu-header" style={{ marginBottom: 8 }}>
            <div>
              <div className="home-menu-label">{t('meal_today_label')}</div>
              <div className="home-menu-target">{t('meal_today_title')}</div>
            </div>
            <div className="home-day-badge">{t('meal_protein')} {eatenProtein} / {target.protein}g</div>
          </div>
          <div className="stage-bar" style={{ marginBottom: 12 }}><div className="stage-bar-fill" style={{ width: `${proteinPct}%` }} /></div>
          <div className="home-menu-list" style={{ marginBottom: 0 }}>
            {meals.map(m => {
              const done = eaten.includes(m.id)
              return (
                <button key={m.id} className={`home-menu-row meal-row tappable${done ? ' done' : ''}`} onClick={() => toggle(m.id)}>
                  <span className="home-menu-num">{done ? '✓' : m.time}</span>
                  <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                    <div className="home-menu-ex-name">{m.title}</div>
                    <div className="home-menu-ex-detail">{m.where} ・ {m.kcal}kcal ・ {t('meal_protein')} {m.protein}g</div>
                  </div>
                </button>
              )
            })}
          </div>
          <div className="meal-hint">{t('meal_tap_hint')}</div>
        </div>
      </div>

      <div className="sec">
        <div className="senpai-card static">
          <div className="senpai-avatar">{COACH.name.slice(0, 1)}</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="senpai-label">{t('coach_line_label')}</div>
            <div className="senpai-line">{COACH_MEAL_TIP}</div>
          </div>
        </div>
        <div className="meal-disclaimer">{t('meal_disclaimer')}</div>
      </div>
    </div>
  )
}
