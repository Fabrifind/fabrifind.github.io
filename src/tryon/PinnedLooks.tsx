import { byId } from '../data/materials'
import { CloseIcon } from '../components/icons/icons'
import { garmentById } from './garments'
import { LookFigure } from './LookFigure'
import { sameLook, type Look } from './looks'
import styles from './PinnedLooks.module.css'

/** Shows her from shoulders to feet in a small polaroid. */
export const THUMB_CROP = { x: 232, y: 230, w: 560, h: 1290 }

export const lookName = (l: Look) => {
  const g = garmentById(l.garment)?.name ?? l.garment
  const f = l.fabric ? byId(l.fabric)?.name : null
  return f ? `${g} in ${f}` : `${g} (toile)`
}

type Props = {
  pins: Look[]
  /** the two looks "compare looks" will open */
  picked: Look[]
  onOpen: (l: Look) => void
  onRemove: (l: Look) => void
  onPick: (l: Look) => void
}

/** The "pinned looks" strip: up to four polaroids. */
export function PinnedLooks({ pins, picked, onOpen, onRemove, onPick }: Props) {
  return (
    <section className={styles.strip} aria-labelledby="pinned-looks">
      <p id="pinned-looks" className={styles.heading}>
        Pinned looks
      </p>
      <ul className={styles.list}>
        {pins.map((l) => {
          const name = lookName(l)
          const isPicked = picked.some((p) => sameLook(p, l))
          return (
            <li key={`${l.garment}|${l.fabric}|${l.dye}`} className={styles.polaroid}>
              <button type="button" className={styles.open} onClick={() => onOpen(l)} aria-label={`Wear ${name} again`}>
                <LookFigure look={l} crop={THUMB_CROP} className={styles.figure} />
              </button>
              <p className={styles.caption}>{name}</p>
              <div className={styles.row}>
                <label className={styles.pick}>
                  <input type="checkbox" checked={isPicked} onChange={() => onPick(l)} />
                  compare
                </label>
                <button
                  type="button"
                  className={styles.remove}
                  onClick={() => onRemove(l)}
                  aria-label={`Unpin ${name}`}
                >
                  <CloseIcon size={12} />
                </button>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
