import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { CloseIcon } from '../icons/icons'
import styles from './ReadingTags.module.css'

export type ShownTag = { id: string; label: string; noMatch?: boolean }

/** How the search was read: small pinned tags, each with a tiny × to take it out. */
export function ReadingTags({ tags, onRemove }: { tags: ShownTag[]; onRemove: (id: string) => void }) {
  const reduced = useReducedMotion()
  if (!tags.length) return null
  return (
    <div className={styles.wrap}>
      <span className={styles.lead}>read as</span>
      <ul className={styles.tags} aria-label="How we read your search">
        <AnimatePresence initial={false}>
          {tags.map((t) => (
            <motion.li
              key={t.id}
              layout={reduced ? false : 'position'}
              className={`${styles.tag} ${t.noMatch ? styles.none : ''}`}
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              transition={{ duration: 0.2 }}
              title={t.noMatch ? 'no match yet' : undefined}
            >
              <span className={styles.text}>
                {t.label}
                {t.noMatch && <span className="visually-hidden"> (no match yet)</span>}
              </span>
              <button
                type="button"
                className={styles.x}
                aria-label={`Remove ${t.label}`}
                onClick={() => onRemove(t.id)}
              >
                <CloseIcon size={11} />
              </button>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </div>
  )
}
