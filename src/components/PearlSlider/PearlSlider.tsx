import { useId } from 'react'
import { PearlPin } from '../PearlPin/PearlPin'
import styles from './PearlSlider.module.css'

type Props = {
  label: string
  value: number
  min: number
  max: number
  onChange: (v: number) => void
  /** words under each end of the track */
  ends?: [string, string]
  /** fill from the middle (two-ended) instead of from the left */
  centred?: boolean
  /** the small script word or number shown beside the label */
  valueText: (v: number) => string
}

/**
 * A native range input (for keyboard, screen readers and touch) laid over a
 * stitched track with a pearl-pin handle. The input is transparent; the
 * drawing follows its value.
 */
export function PearlSlider({ label, value, min, max, onChange, ends, centred, valueText }: Props) {
  const id = useId()
  const pct = ((value - min) / (max - min)) * 100
  const from = centred ? Math.min(50, pct) : 0
  const to = centred ? Math.max(50, pct) : pct
  const text = valueText(value)

  return (
    <div className={styles.slider}>
      <div className={styles.head}>
        <label htmlFor={id} className={styles.label}>
          {label}
        </label>
        <span className={styles.value} aria-hidden="true">
          {text}
        </span>
      </div>
      <div className={styles.trackWrap}>
        <span className={styles.track} aria-hidden="true" />
        <span
          className={styles.fill}
          aria-hidden="true"
          style={{ left: `${from}%`, width: `${to - from}%` }}
        />
        {centred && <span className={styles.middle} aria-hidden="true" />}
        <span className={styles.handle} aria-hidden="true" style={{ left: `${pct}%` }}>
          <PearlPin size={16} needle={10} />
        </span>
        <input
          id={id}
          className={styles.input}
          type="range"
          min={min}
          max={max}
          step={1}
          value={value}
          aria-valuetext={text}
          onChange={(e) => onChange(+e.target.value)}
        />
      </div>
      {ends && (
        <div className={styles.ends} aria-hidden="true">
          <span>{ends[0]}</span>
          <span>{ends[1]}</span>
        </div>
      )}
    </div>
  )
}
