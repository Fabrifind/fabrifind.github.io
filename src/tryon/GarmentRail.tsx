import type { GarmentDef } from './garments'
import styles from './GarmentRail.module.css'

type Props = {
  garments: GarmentDef[]
  active: string
  onPick: (id: string) => void
  /** the current project, if there is one: its name and garments come first */
  project?: { name: string; garments: GarmentDef[] } | null
}

function Tile({ g, active, onPick }: { g: GarmentDef; active: boolean; onPick: (id: string) => void }) {
  return (
    <li>
      <button
        type="button"
        className={`${styles.tile} ${active ? styles.active : ''}`}
        aria-pressed={active}
        onClick={() => onPick(g.id)}
      >
        <svg viewBox="0 0 48 48" className={styles.icon} aria-hidden="true">
          <path d={g.icon} />
        </svg>
        <span className={styles.name}>{g.name}</span>
      </button>
    </li>
  )
}

/** The garment rail: the project's garments first (if any), then all of them. */
export function GarmentRail({ garments, active, onPick, project }: Props) {
  return (
    <section className={styles.rail} aria-label="Garments">
      {project && project.garments.length > 0 && (
        <div className={styles.row}>
          <p className={styles.project}>{project.name}</p>
          <ul className={styles.tiles}>
            {project.garments.map((g) => (
              <Tile key={g.id} g={g} active={g.id === active} onPick={onPick} />
            ))}
          </ul>
        </div>
      )}
      <div className={styles.row}>
        <p className={styles.heading}>All garments</p>
        {garments.length ? (
          <ul className={styles.tiles}>
            {garments.map((g) => (
              <Tile key={g.id} g={g} active={g.id === active} onPick={onPick} />
            ))}
          </ul>
        ) : (
          <p className={styles.empty}>menswear garments arrive with the menswear model</p>
        )}
      </div>
    </section>
  )
}
