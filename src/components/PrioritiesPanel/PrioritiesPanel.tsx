import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { fabricUrl } from '../../config'
import type { Priorities } from '../../ranking'
import { PriorityControls } from '../PriorityControls/PriorityControls'
import { CloseIcon } from '../icons/icons'
import styles from './PrioritiesPanel.module.css'

type Props = { value: Priorities; onChange: (p: Priorities) => void; onReset: () => void }

function Contents({ value, onChange, onReset, titleId }: Props & { titleId: string }) {
  return (
    <>
      <div
        className={styles.lining}
        aria-hidden="true"
        style={{ backgroundImage: `url("${fabricUrl()}")` }}
      />
      <div className={styles.inner}>
        <h2 id={titleId} className={styles.title}>
          what matters to me
        </h2>
        <PriorityControls value={value} onChange={onChange} onReset={onReset} />
        <button type="button" className={styles.reset} onClick={onReset}>
          reset
        </button>
      </div>
    </>
  )
}

/** Desktop: always open beside the board, sticky while the cards scroll. */
export function PrioritiesPanel(props: Props) {
  return (
    <aside className={styles.panel} aria-labelledby="matters-title">
      <Contents {...props} titleId="matters-title" />
    </aside>
  )
}

/** Phones: the same controls in a pull-up sheet. */
export function PrioritiesSheet({ onClose, ...props }: Props & { onClose: () => void }) {
  const reduced = useReducedMotion()
  const sheet = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    sheet.current?.querySelector<HTMLElement>('input')?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      prev?.focus()
    }
  }, [onClose])

  // portalled to <body> so it sits above the compare tray, outside the page's stacking context
  return createPortal(
    <motion.div
      className={styles.backdrop}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <motion.div
        ref={sheet}
        className={styles.sheet}
        role="dialog"
        aria-modal="true"
        aria-labelledby="matters-sheet-title"
        initial={reduced ? { opacity: 0 } : { y: '100%' }}
        animate={reduced ? { opacity: 1 } : { y: 0 }}
        exit={reduced ? { opacity: 0 } : { y: '100%' }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      >
        <button type="button" className={styles.close} aria-label="Close" onClick={onClose}>
          <CloseIcon size={18} />
        </button>
        <Contents {...props} titleId="matters-sheet-title" />
      </motion.div>
    </motion.div>,
    document.body,
  )
}
