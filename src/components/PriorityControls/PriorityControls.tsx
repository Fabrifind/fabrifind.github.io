import { config } from '../../config'
import { MODES } from '../../config/modes'
import { useMode } from '../../mode/ModeContext'
import { usePriorities } from '../../discover/PrioritiesContext'
import type { Priorities } from '../../ranking'
import { PearlSlider } from '../PearlSlider/PearlSlider'
import styles from './PriorityControls.module.css'

const importance = (v: number) =>
  v <= 10 ? 'not at all' : v <= 35 ? 'a little' : v <= 65 ? 'somewhat' : v <= 88 ? 'a lot' : 'most of all'

const drapeWords = (v: number) =>
  Math.abs(v) <= 8
    ? "doesn't matter"
    : `${Math.abs(v) < 60 ? 'a little ' : ''}${v < 0 ? 'flowy' : 'structured'}`

type Props = { value: Priorities; onChange: (p: Priorities) => void; onReset: () => void }

/** The four "what matters to me" controls. */
export function PriorityControls({ value, onChange, onReset }: Props) {
  const { mode } = useMode()
  const { custom } = usePriorities()
  const set = (k: keyof Priorities) => (v: number) => onChange({ ...value, [k]: v })
  return (
    <div className={styles.controls}>
      {/* your own values survive a mode switch; this brings the mode's back */}
      {custom && (
        <button type="button" className={styles.useDefaults} onClick={onReset}>
          use {MODES[mode].short} defaults
        </button>
      )}
      <PearlSlider
        label="Sustainability"
        value={value.sustainability}
        min={0}
        max={100}
        onChange={set('sustainability')}
        valueText={importance}
      />
      <PearlSlider
        label="Affordability"
        value={value.affordability}
        min={0}
        max={100}
        onChange={set('affordability')}
        valueText={importance}
      />
      <PearlSlider
        label={MODES[mode].availabilityLabel}
        value={value.smallQty}
        min={0}
        max={100}
        onChange={set('smallQty')}
        valueText={importance}
      />
      {config.drapeMode === 'twoEnded' ? (
        <PearlSlider
          label="Drape"
          value={value.drape}
          min={-100}
          max={100}
          centred
          ends={['flowy', 'structured']}
          onChange={set('drape')}
          valueText={drapeWords}
        />
      ) : (
        <PearlSlider
          label="Fluid drape"
          value={Math.max(0, value.drape)}
          min={0}
          max={100}
          onChange={set('drape')}
          valueText={importance}
        />
      )}
    </div>
  )
}
