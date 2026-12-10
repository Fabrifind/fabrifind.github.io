import { useEffect, useRef, type KeyboardEvent } from 'react'
import { motion } from 'framer-motion'
import { usePriorities } from '../../discover/PrioritiesContext'
import { PriorityControls } from '../PriorityControls/PriorityControls'
import { CloseIcon } from '../icons/icons'
import styles from './PrioritiesPopover.module.css'

type Props = { onClose: () => void; anchor: React.RefObject<HTMLElement> }

/**
 * "set what matters ✦": a centred paper card over the page, like the guided questions.
 * The values travel with the next search.
 */
export function PrioritiesPopover({ onClose, anchor }: Props) {
  const { priorities, setPriorities, reset } = usePriorities()
  const card = useRef<HTMLDivElement>(null)

  const close = () => {
    onClose()
    anchor.current?.focus()
  }

  useEffect(() => {
    const id = window.setTimeout(
      () => card.current?.querySelector<HTMLElement>('input')?.focus({ preventScroll: true }),
      30,
    )
    return () => clearTimeout(id)
  }, [])

  // simple focus trap + escape
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      close()
      return
    }
    if (e.key !== 'Tab' || !card.current) return
    const f = card.current.querySelectorAll<HTMLElement>(
      'button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
    )
    if (!f.length) return
    const first = f[0]
    const last = f[f.length - 1]
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }

  return (
    <motion.div
      className={styles.backdrop}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
      onPointerDown={(e) => e.target === e.currentTarget && close()}
    >
      <motion.div
        ref={card}
        id="what-matters"
        className={styles.card}
        role="dialog"
        aria-modal="true"
        aria-labelledby="what-matters-title"
        onKeyDown={onKeyDown}
        initial={{ opacity: 0, y: 14, rotate: -0.6 }}
        animate={{ opacity: 1, y: 0, rotate: 0 }}
        exit={{ opacity: 0, y: 8 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      >
        <button type="button" className={styles.close} aria-label="Close" onClick={close}>
          <CloseIcon />
        </button>

        <p className={styles.count}>set what matters</p>
        <h2 id="what-matters-title" className={styles.title}>
          What matters to you?
        </h2>

        <PriorityControls value={priorities} onChange={setPriorities} onReset={reset} />

        <div className={styles.foot}>
          <button type="button" className={styles.reset} onClick={reset}>
            reset
          </button>
          <button type="button" className={styles.done} onClick={close}>
            done
          </button>
        </div>
        <p className={styles.note}>kept for your next search</p>
      </motion.div>
    </motion.div>
  )
}
