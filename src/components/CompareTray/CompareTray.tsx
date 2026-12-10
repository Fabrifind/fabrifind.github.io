import { useState, type DragEvent } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { fabricUrl } from '../../config'
import { byId } from '../../data/materials'
import { COMPARE_MAX, useCompare } from '../../compare/CompareContext'
import { FabricSwatch } from '../FabricSwatch/FabricSwatch'
import { PearlPin } from '../PearlPin/PearlPin'
import { CloseIcon } from '../icons/icons'
import { DRAG_TYPE } from '../SwatchCard/SwatchCard'
import styles from './CompareTray.module.css'

/** Slim bar at the bottom: three pinned slots. "+ compare" or dropping a card fills them. */
export function CompareTray() {
  const { ids, add, remove } = useCompare()
  const [over, setOver] = useState(false)
  const reduced = useReducedMotion()

  const onDragOver = (e: DragEvent) => {
    if (!e.dataTransfer.types.includes(DRAG_TYPE)) return
    e.preventDefault()
    e.dataTransfer.dropEffect = 'copy'
    setOver(true)
  }
  const onDrop = (e: DragEvent) => {
    const id = e.dataTransfer.getData(DRAG_TYPE)
    setOver(false)
    if (id) {
      e.preventDefault()
      add(id)
    }
  }

  return (
    <motion.div
      className={`${styles.tray} ${over ? styles.over : ''}`}
      role="region"
      aria-label="Compare tray"
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduced ? { opacity: 0 } : { opacity: 0, y: 30 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      onDragOver={onDragOver}
      onDragLeave={() => setOver(false)}
      onDrop={onDrop}
    >
      <div className={styles.edge} aria-hidden="true" style={{ backgroundImage: `url("${fabricUrl()}")` }} />
      <div className={styles.body}>
        <p className={styles.hint} aria-live="polite">
          {ids.length === 0
            ? 'pin up to three to compare'
            : ids.length === 1
              ? 'add one or two more'
              : `${ids.length} pinned`}
        </p>
        <ul className={styles.slots}>
          {Array.from({ length: COMPARE_MAX }, (_, i) => {
            const m = ids[i] ? byId(ids[i]) : undefined
            return (
              <li key={i} className={`${styles.slot} ${m ? styles.filled : ''}`}>
                <PearlPin className={styles.pin} size={10} needle={5} />
                <AnimatePresence mode="popLayout">
                  {m && (
                    <motion.div
                      key={m.id}
                      className={styles.mini}
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.9 }}
                      transition={{ duration: 0.2 }}
                    >
                      <FabricSwatch id={m.id} className={styles.cloth} />
                      <span className={styles.name}>{m.name}</span>
                      <button
                        type="button"
                        className={styles.remove}
                        aria-label={`Remove ${m.name} from compare`}
                        onClick={() => remove(m.id)}
                      >
                        <CloseIcon size={10} />
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </li>
            )
          })}
        </ul>
        <AnimatePresence>
          {ids.length >= 2 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <Link to={`/compare?ids=${ids.join(',')}`} className={styles.go}>
                compare these <span aria-hidden="true">→</span>
              </Link>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  )
}
