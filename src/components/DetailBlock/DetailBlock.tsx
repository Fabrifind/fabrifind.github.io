import { useEffect, useId, useState, type ReactNode } from 'react'
import type { Evidence } from '../../data/materials'
import { EvidenceStamp } from '../EvidenceStamp/EvidenceStamp'
import { Expand, MoreButton } from '../Expand/Expand'
import styles from './DetailBlock.module.css'

export type DetailRow = { key: string; label: string; value: ReactNode; evidence?: Evidence[] }

type Props = {
  title: string
  script: string
  rows: DetailRow[]
  more?: DetailRow[]
  /** start with "show more" expanded (the mode's blocks open first) */
  openFirst?: boolean
}

/** A dashed paper card of [label] + value rows, with the rest under "show more". */
export function DetailBlock({ title, script, rows, more = [], openFirst = false }: Props) {
  const [open, setOpen] = useState(openFirst)
  // a mode switch re-opens the blocks that mode cares about
  useEffect(() => setOpen(openFirst), [openFirst])
  const id = useId()
  return (
    <section className={styles.block} aria-labelledby={`${id}-title`}>
      <header className={styles.head}>
        <h2 id={`${id}-title`} className={styles.title}>
          {title}
        </h2>
        <p className={styles.script}>{script}</p>
      </header>
      <Rows rows={rows} />
      {more.length > 0 && (
        <>
          <Expand open={open} id={`${id}-more`}>
            <Rows rows={more} />
          </Expand>
          <MoreButton open={open} controls={`${id}-more`} onToggle={() => setOpen((o) => !o)} className={styles.more} />
        </>
      )}
    </section>
  )
}

function Rows({ rows }: { rows: DetailRow[] }) {
  return (
    <dl className={styles.rows}>
      {rows.map((r) => (
        <div key={r.key} className={styles.row}>
          <dt className={styles.label}>{r.label}</dt>
          <dd className={styles.value}>
            <span>{r.value}</span>
            {!!r.evidence?.length && <LineStamps evidence={r.evidence} />}
          </dd>
        </div>
      ))}
    </dl>
  )
}

/** The mini stamps beside a line that a source backs up; hover shows the claim. */
export function LineStamps({ evidence }: { evidence: Evidence[] }) {
  return (
    <span className={styles.stamps}>
      {evidence.map((e, i) => (
        <span key={i} className={styles.stamp} title={`${e.status}: ${e.claim}`}>
          <EvidenceStamp status={e.status} size={16} title={false} />
        </span>
      ))}
      <span className="visually-hidden">
        (sources: {evidence.map((e) => e.status.toLowerCase()).join(', ')})
      </span>
    </span>
  )
}
