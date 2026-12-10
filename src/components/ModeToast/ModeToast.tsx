import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useMode } from '../../mode/ModeContext'
import styles from './ModeToast.module.css'

/** A small paper note under the top bar for a moment after switching modes. */
export function ModeToast() {
  const { toast } = useMode()
  const reduced = useReducedMotion()
  return (
    <div className={styles.slot} role="status" aria-live="polite">
      <AnimatePresence>
        {toast && (
          <motion.p
            key={toast.id}
            className={styles.toast}
            initial={reduced ? false : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, y: -4 }}
            transition={{ duration: reduced ? 0 : 0.25, ease: [0.22, 1, 0.36, 1] }}
          >
            {toast.text}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  )
}
