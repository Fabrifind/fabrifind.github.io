import { useId, useState, type CSSProperties, type ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { STATUS_ORDER, type Evidence, type EvidenceStatus } from '../../data/materials'
import { EvidenceStamp } from '../EvidenceStamp/EvidenceStamp'
import styles from './DetailBlock.module.css'

export type DetailRow = { key: string; label: string; value: ReactNode; evidence?: Evidence[] }

type Props = {
  title: string
  script: string
  /** one short line under the title, built from the real data */
  summary: string
  rows: DetailRow[]
  open: boolean
  onToggle: () => void
  style?: CSSProperties
}

/** A white card that opens and closes from its header: title, script subtitle, summary, then every row. */
export function DetailBlock({ title, script, summary, rows, open, onToggle, style }: Props) {
  const id = useId()
  const reduced = useReducedMotion()
  // clip only while it moves, so a row's tooltip isn't cut off once it's open
  const [moving, setMoving] = useState(false)
  const shut = reduced ? { opacity: 1 } : { height: 0, opacity: 0 }

  return (
    <section className={styles.block} data-open={open} style={style} aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className={styles.heading}>
        <button
          type="button"
          className={styles.head}
          aria-expanded={open}
          aria-controls={`${id}-rows`}
          onClick={onToggle}
        >
          <span className={styles.titleLine}>
            <span className={styles.title}>{title}</span>
            <span className={styles.script}>{script}</span>
          </span>
          {summary && <span className={styles.summary}>{summary}</span>}
          <svg className={styles.chevron} width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
            <path d="M3 5.2l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </h2>
      <div id={`${id}-rows`}>
        <AnimatePresence initial={false}>
          {open && (
            <motion.div
              key="rows"
              style={{ overflow: moving ? 'hidden' : 'visible' }}
              initial={shut}
              animate={reduced ? { opacity: 1 } : { height: 'auto', opacity: 1 }}
              exit={shut}
              transition={{ duration: reduced ? 0 : 0.25, ease: [0.22, 1, 0.36, 1] }}
              onAnimationStart={() => setMoving(true)}
              onAnimationComplete={() => setMoving(false)}
            >
              <dl className={styles.rows}>
                {rows.map((r) => (
                  <div key={r.key} className={styles.row}>
                    <dt className={styles.label}>{r.label}</dt>
                    <dd className={styles.value}>
                      <span className={styles.text}>{r.value}</span>
                      {!!r.evidence?.length && <RowMark evidence={r.evidence} />}
                    </dd>
                  </div>
                ))}
              </dl>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  )
}

/** What each kind of source means, in plain words. */
const PLAIN: Record<EvidenceStatus, string> = {
  Verified: 'Checked: an independent body, certifier or official record backs this.',
  'Research-based': 'From a published study or research institute.',
  Reported: 'Reported in the news.',
  Unverified: "Not checked yet: this is the brand, mill or seller's own claim.",
  'To check': 'Worth checking yourself on the swatch.',
}

/** One small round mark at the end of a row, for its strongest source; hover or focus explains it. */
function RowMark({ evidence }: { evidence: Evidence[] }) {
  const tipId = useId()
  const best = STATUS_ORDER.find((s) => evidence.some((e) => e.status === s)) ?? evidence[0].status
  const kinds = STATUS_ORDER.filter((s) => evidence.some((e) => e.status === s))
  const sources = [...new Set(evidence.map((e) => e.source))]
  return (
    <span className={styles.mark} tabIndex={0} aria-describedby={tipId} data-status={best}>
      {best === 'Verified' ? (
        <span className={styles.glyph} aria-hidden="true">
          ✓
        </span>
      ) : best === 'Unverified' ? (
        <span className={styles.glyph} aria-hidden="true">
          ?
        </span>
      ) : (
        <EvidenceStamp status={best} size={18} title={false} />
      )}
      <span className="visually-hidden">Source</span>
      <span id={tipId} role="tooltip" className={styles.tip}>
        {kinds.map((k) => (
          <span key={k} className={styles.tipLine}>
            {PLAIN[k]}
          </span>
        ))}
        <span className={styles.tipSource}>Source: {sources.join('; ')}</span>
      </span>
    </span>
  )
}
