import LongPressButton from '../../components/LongPressButton'

// − value ＋ (hold to repeat). Used for height/weight now, kg/reps in the session later.
export default function Stepper({ label, value, unit, onMinus, onPlus, format = v => v }) {
  return (
    <div className="v2-stepper" role="group" aria-label={label}>
      <LongPressButton className="v2-stepper-btn" aria-label={`${label}を減らす`} onPress={onMinus}>−</LongPressButton>
      <div className="v2-stepper-val" aria-live="polite">
        <span>{format(value)}</span><small>{unit}</small>
      </div>
      <LongPressButton className="v2-stepper-btn" aria-label={`${label}を増やす`} onPress={onPlus}>＋</LongPressButton>
    </div>
  )
}
