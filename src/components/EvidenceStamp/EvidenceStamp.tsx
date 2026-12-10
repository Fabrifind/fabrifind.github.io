import type { EvidenceStatus } from '../../data/materials'
import { statusLegend } from '../../data/materials'
import styles from './EvidenceStamp.module.css'

// Ink-stamp marks for the five evidence statuses. A shared SVG filter roughens
// the edges and knocks a little ink out, like a rubber stamp on paper.

const TONE: Record<EvidenceStatus, string> = {
  Verified: 'var(--wine)',
  'Research-based': 'var(--ink)',
  Reported: 'var(--ink)',
  Unverified: 'rgba(var(--ink-rgb), 0.5)',
  'To check': 'var(--sage-deep)',
}

const GLYPH: Record<EvidenceStatus, JSX.Element> = {
  // check mark
  Verified: <path d="M7.4 12.4l3 3 6.2-6.8" />,
  // small open book
  'Research-based': (
    <>
      <path d="M12 8.6c-1.6-1-3.4-1.3-5.2-1v7.6c1.8-.3 3.6 0 5.2 1 1.6-1 3.4-1.3 5.2-1V7.6c-1.8-.3-3.6 0-5.2 1Z" />
      <path d="M12 8.6v7.6" />
    </>
  ),
  // folded newspaper
  Reported: (
    <>
      <path d="M7 8h8.4v8H8.2A1.2 1.2 0 0 1 7 14.8Z" />
      <path d="M15.4 10.2h1.6v4.8a1 1 0 0 1-1 1" />
      <path d="M8.8 10.2h4.6M8.8 12.2h4.6M8.8 14.1h3" />
    </>
  ),
  // question mark (the dashed ring is drawn below)
  Unverified: (
    <>
      <path d="M10 10.1a2.1 2.1 0 1 1 3 1.9c-.7.4-1 .8-1 1.6" />
      <path d="M12 15.9v.1" />
    </>
  ),
  // pencil
  'To check': (
    <>
      <path d="M8 16l.6-2.6 6.2-6.2 2 2-6.2 6.2Z" />
      <path d="M13.8 8.2l2 2" />
    </>
  ),
}

/** Defs for the stamp texture; rendered once near the root. */
export function StampDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
      <filter id="mf-stamp" x="-10%" y="-10%" width="120%" height="120%">
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4" result="n" />
        <feDisplacementMap
          in="SourceGraphic"
          in2="n"
          scale="0.9"
          xChannelSelector="R"
          yChannelSelector="G"
          result="d"
        />
        <feTurbulence type="fractalNoise" baseFrequency="1.6" numOctaves="1" seed="9" result="speck" />
        <feColorMatrix in="speck" result="mask" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.4 2.05" />
        <feComposite in="d" in2="mask" operator="in" />
      </filter>
    </svg>
  )
}

type Props = { status: EvidenceStatus; size?: number; title?: boolean }

export function EvidenceStamp({ status, size = 20, title = true }: Props) {
  return (
    <svg
      className={styles.stamp}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      style={{ color: TONE[status] }}
      role={title ? 'img' : undefined}
      aria-label={title ? status : undefined}
      aria-hidden={title ? undefined : true}
    >
      {title && <title>{`${status}: ${statusLegend[status]}`}</title>}
      <g
        filter="url(#mf-stamp)"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {status === 'Unverified' ? (
          <circle cx="12" cy="12" r="9.6" strokeWidth="1.3" strokeDasharray="2.2 2" />
        ) : (
          <>
            <circle cx="12" cy="12" r="9.8" strokeWidth="1.4" />
            <circle cx="12" cy="12" r="8.2" strokeWidth="0.5" opacity="0.7" />
          </>
        )}
        <g strokeWidth="1.35">{GLYPH[status]}</g>
      </g>
    </svg>
  )
}

/** "✓2 · R1 · ?2": one mini stamp per status present, with its count (and its name, when `named`). */
export function EvidenceSummary({
  counts,
  named = false,
}: {
  counts: { status: EvidenceStatus; count: number }[]
  named?: boolean
}) {
  const label = counts.map((c) => `${c.count} ${c.status.toLowerCase()}`).join(', ')
  return (
    <ul className={styles.summary} aria-label={`Evidence: ${label}`}>
      {counts.map((c) => (
        <li key={c.status} title={`${c.count} ${c.status}: ${statusLegend[c.status]}`}>
          <EvidenceStamp status={c.status} size={17} title={false} />
          <span aria-hidden="true">
            {c.count}
            {named && ` ${c.status.toLowerCase()}`}
          </span>
        </li>
      ))}
    </ul>
  )
}
