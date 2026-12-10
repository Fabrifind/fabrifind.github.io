import { motion, useReducedMotion } from 'framer-motion'
import styles from './PaperToast.module.css'

export type Toast = {
  id: number
  text: string
  /** "open →", "undo" */
  action?: { label: string; onClick: () => void }
  /** how long it stays, in ms */
  ms?: number
}

/** A small paper note above the floating capsule: "saved to Chapter 1 · Summer Collection  open →". */
export function PaperToast({ toast, onClose }: { toast: Toast | null; onClose: () => void }) {
  const reduced = useReducedMotion()
  return (
    <div className={styles.slot} role="status" aria-live="polite">
      {/* a new note replaces the old one at once, so a stale "undo" is never left to click */}
      {toast && (
          <motion.div
            key={toast.id}
            className={styles.toast}
            initial={reduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduced ? 0 : 0.25, ease: [0.22, 1, 0.36, 1] }}
          >
            <span>{toast.text}</span>
            {toast.action && (
              <button
                type="button"
                className={styles.action}
                onClick={() => {
                  toast.action!.onClick()
                  onClose()
                }}
              >
                {toast.action.label}
              </button>
            )}
          </motion.div>
        )}
    </div>
  )
}
