import { useState } from 'react'
import { evidenceCounts, STATUS_ORDER, statusLegend, type Material } from '../../data/materials'
import { dateText } from '../../material/profile'
import { EvidenceStamp, EvidenceSummary } from '../EvidenceStamp/EvidenceStamp'
import { Expand, MoreButton } from '../Expand/Expand'
import styles from './SourcesList.module.css'

/** "Where did this information come from?": one calm line, the stamped slips on request. */
export function SourcesList({ material: m, defaultOpen = false }: { material: Material; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen)
  const n = m.evidence.length
  return (
    <section className={styles.sources} aria-labelledby="sources-title">
      <div className={styles.line}>
        <h2 id="sources-title" className={styles.title}>
          Where did this information come from?
        </h2>
        <EvidenceSummary counts={evidenceCounts(m)} named />
        <MoreButton open={open} controls="sources-list" onToggle={() => setOpen((o) => !o)}>
          {open ? 'show less ↑' : `show all ${n} ${n === 1 ? 'source' : 'sources'} ↓`}
        </MoreButton>
      </div>

      <Expand open={open} id="sources-list">
        <div className={styles.inner}>
          <ul className={styles.legend} aria-label="What the stamps mean">
            {STATUS_ORDER.map((s) => (
              <li key={s}>
                <EvidenceStamp status={s} size={18} title={false} />
                <span>
                  <strong>{s}</strong> {statusLegend[s]}
                </span>
              </li>
            ))}
          </ul>

          <ul className={styles.slips}>
            {m.evidence.map((e, i) => (
              <li key={i} className={styles.slip} data-status={e.status}>
                <EvidenceStamp status={e.status} size={40} />
                <div className={styles.body}>
                  <p className={styles.claim}>{e.claim}</p>
                  <p className={styles.meta}>
                    {[e.status, e.sourceType, e.source, e.checked && `checked ${dateText(e.checked)}`]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
                {e.url ? (
                  <a className={styles.link} href={e.url} target="_blank" rel="noopener noreferrer">
                    SOURCE <span aria-hidden="true">↗</span>
                    <span className="visually-hidden"> (opens in a new tab)</span>
                  </a>
                ) : (
                  <span className={`${styles.link} ${styles.yours}`}>your swatch test</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      </Expand>
    </section>
  )
}
