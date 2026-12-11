import { NOT_PUBLISHED } from '../../data/materials'
import styles from './DotsRating.module.css'

type Props = {
  label: string
  /** 1–5, or null when the data doesn't have it */
  value: number | null
  /** 'fill' fills segments up to the value; 'scale' marks one position between two ends */
  mode?: 'fill' | 'scale'
  ends?: [string, string]
}

export function DotsRating({ label, value, mode = 'fill', ends }: Props) {
  const v = value == null ? null : Math.max(1, Math.min(5, Math.round(value)))
  const spoken =
    v == null
      ? NOT_PUBLISHED
      : mode === 'scale' && ends
        ? `${v} of 5, from ${ends[0]} to ${ends[1]}`
        : `${v} of 5`
  return (
    <div className={styles.row}>
      <dt className={styles.label}>
        {label}
        {ends && (
          <span className={styles.ends} aria-hidden="true">
            {ends[0]} ↔ {ends[1]}
          </span>
        )}
      </dt>
      <dd className={styles.dots} aria-label={spoken}>
        {v == null ? (
          <span className={styles.missing}>{NOT_PUBLISHED}</span>
        ) : (
          Array.from({ length: 5 }, (_, i) => {
            const on = mode === 'fill' ? i < v : i === v - 1
            return <span key={i} aria-hidden="true" className={`${styles.dot} ${on ? styles.on : ''}`} />
          })
        )}
      </dd>
    </div>
  )
}
