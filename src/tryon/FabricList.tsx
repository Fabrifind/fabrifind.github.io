import { FabricSwatch } from '../components/FabricSwatch/FabricSwatch'
import { priceText, type Material } from '../data/materials'
import { DRAG_TYPE } from './ModelStage'
import styles from './FabricList.module.css'

export type Source = 'shortlist' | 'wishlist' | 'all'
const SOURCES: { id: Source; label: string }[] = [
  { id: 'shortlist', label: 'Shortlist' },
  { id: 'wishlist', label: 'Wishlist' },
  { id: 'all', label: 'All' },
]

type Props = {
  source: Source
  onSource: (s: Source) => void
  items: Material[]
  selected: string | null
  onApply: (id: string) => void
}

/** "Your fabrics": cards to drag onto the model, or tap. */
export function FabricList({ source, onSource, items, selected, onApply }: Props) {
  return (
    <section className={styles.panel} aria-labelledby="tryon-fabrics">
      <h2 id="tryon-fabrics" className={styles.label}>
        Your fabrics
      </h2>
      <div className={styles.sources} role="group" aria-label="Which fabrics">
        {SOURCES.map((s, i) => (
          <span key={s.id} className={styles.sourceItem}>
            {i > 0 && (
              <span className={styles.dot} aria-hidden="true">
                ·
              </span>
            )}
            <button
              type="button"
              className={styles.source}
              aria-pressed={source === s.id}
              onClick={() => onSource(s.id)}
            >
              {s.label}
            </button>
          </span>
        ))}
      </div>
      {items.length ? (
        <ul className={styles.list}>
          {items.map((m) => (
            <li key={m.id}>
              <button
                type="button"
                draggable
                className={`${styles.card} ${selected === m.id ? styles.selected : ''}`}
                aria-pressed={selected === m.id}
                aria-label={`Try ${m.name} on the model`}
                onClick={() => onApply(m.id)}
                onDragStart={(e) => {
                  e.dataTransfer.setData(DRAG_TYPE, m.id)
                  e.dataTransfer.setData('text/plain', m.name)
                  e.dataTransfer.effectAllowed = 'copy'
                }}
              >
                <span className={styles.peel}>
                  <FabricSwatch id={m.id} pinked={false} className={styles.swatch} />
                </span>
                <span className={styles.text}>
                  <span className={styles.name}>{m.name}</span>
                  <span className={styles.price}>{priceText(m)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.empty}>
          {source === 'shortlist'
            ? 'nothing shortlisted yet: add materials to compare, or pick from All'
            : 'nothing saved yet: tap the ribbon on a swatch to keep it'}
        </p>
      )}
      <p className={styles.hint}>drag one onto the model, or tap it</p>
    </section>
  )
}
