import type { CSSProperties } from 'react'
import { tryonUrl } from './assets'
import type { GarmentDef, GarmentKind } from './garments'
import styles from './GarmentRail.module.css'

type Props = {
  garments: GarmentDef[]
  /** the garments being worn */
  active: string[]
  onPick: (id: string) => void
}

const GROUPS: { kind: GarmentKind; label: string }[] = [
  { kind: 'dress', label: 'Dresses' },
  { kind: 'top', label: 'Tops' },
  { kind: 'skirt', label: 'Skirts' },
]

function Card({ g, active, onPick }: { g: GarmentDef; active: boolean; onPick: (id: string) => void }) {
  // the garment's own line drawing, used as a mask so it can turn burgundy when worn
  const drawing = { '--drawing': `url("${tryonUrl(`${g.id}-outline.png`)}")` } as CSSProperties
  return (
    <li>
      <button
        type="button"
        className={`${styles.card} ${active ? styles.active : ''}`}
        aria-pressed={active}
        onClick={() => onPick(g.id)}
      >
        <span className={styles.drawing} style={drawing} aria-hidden="true" />
        <span className={styles.name}>{g.name}</span>
      </button>
    </li>
  )
}

/** The garment picker: dresses, tops and skirts, each a line drawing of the garment. */
export function GarmentRail({ garments, active, onPick }: Props) {
  if (!garments.length) {
    return (
      <section className={styles.rail} aria-label="Garments">
        <p className={styles.empty}>menswear garments arrive with the menswear model</p>
      </section>
    )
  }
  return (
    <section className={styles.rail} aria-label="Garments">
      {GROUPS.map(({ kind, label }) => {
        const list = garments.filter((g) => g.kind === kind)
        if (!list.length) return null
        return (
          <div key={kind} className={styles.group} role="group" aria-labelledby={`garments-${kind}`}>
            <p id={`garments-${kind}`} className={styles.label}>
              {label}
            </p>
            <ul className={styles.cards}>
              {list.map((g) => (
                <Card key={g.id} g={g} active={active.includes(g.id)} onPick={onPick} />
              ))}
            </ul>
          </div>
        )
      })}
    </section>
  )
}
