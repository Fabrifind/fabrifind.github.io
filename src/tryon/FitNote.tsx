import { Link } from 'react-router-dom'
import { FabricSwatch } from '../components/FabricSwatch/FabricSwatch'
import { useCompare } from '../compare/CompareContext'
import type { Material } from '../data/materials'
import { useMode } from '../mode/ModeContext'
import { facts, verdict } from './verdict'
import type { GarmentDef } from './garments'
import styles from './FitNote.module.css'

type Props = {
  garment: GarmentDef | undefined
  material: Material | null
  /** "<fabric> moves a lot", shown when motion is reduced and "let it move" was pressed */
  motionNote?: string | null
  /** compact: no links, for the compare spread */
  compact?: boolean
  dyeName?: string | null
}

/** A calm paper card: the verdict for this garment in this fabric, from the data. */
export function FitNote({ garment, material, motionNote, compact = false, dyeName }: Props) {
  const { mode } = useMode()
  const compare = useCompare()
  if (!garment || !material) {
    return (
      <div className={`${styles.note} ${styles.waiting}`}>
        <p className={styles.script}>drop a fabric to see it worn</p>
      </div>
    )
  }
  const v = verdict(garment, material)
  const f = facts(material, mode)
  return (
    <div className={styles.note} aria-live="polite">
      <div className={styles.head}>
        <p className={styles.title}>
          {garment.name} in {material.name}
          {dyeName && dyeName !== 'undyed' ? <span className={styles.dye}>, {dyeName}-dyed</span> : null}
        </p>
        {!compact && (
          <span className={styles.closeup} title="up close">
            <FabricSwatch id={material.id} pinked={false} />
          </span>
        )}
      </div>
      <p className={`${styles.verdict} ${styles[v.kind]}`}>{v.text}</p>
      <ul className={styles.facts}>
        <li>
          <span className={styles.key}>[drape]</span> {f.drape}
        </li>
        <li>
          <span className={styles.key}>[price]</span> {f.price}
        </li>
        <li>
          <span className={styles.key}>[avoid]</span> {f.avoid}
        </li>
      </ul>
      {motionNote && <p className={styles.motion}>{motionNote}</p>}
      {!compact && (
        <p className={styles.links}>
          <Link to={`/material/${material.id}`}>open material →</Link>
          <button
            type="button"
            className={styles.add}
            onClick={() => compare.add(material.id)}
            disabled={compare.has(material.id) || compare.full}
          >
            {compare.has(material.id) ? 'in compare' : compare.full ? 'compare is full' : '+ compare'}
          </button>
        </p>
      )}
    </div>
  )
}
