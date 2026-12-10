import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { motion, useReducedMotion } from 'framer-motion'
import styles from './PaperDialog.module.css'

const FOCUSABLE =
  'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'

type Props = {
  labelledBy: string
  onClose: () => void
  children: ReactNode
  /** what gets focus first; defaults to the first control */
  initialFocus?: string
  className?: string
}

/**
 * A paper card over a dimmed page: focus stays inside, Esc or a click outside closes it.
 * On phones it rises from the bottom as a sheet.
 */
export function PaperDialog({ labelledBy, onClose, children, initialFocus, className = '' }: Props) {
  const card = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion()
  const close = useRef(onClose)
  close.current = onClose

  useEffect(() => {
    const el = card.current
    const first = (initialFocus && el?.querySelector<HTMLElement>(initialFocus)) || el?.querySelector<HTMLElement>(FOCUSABLE)
    first?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        // an inline input inside the card handles its own Esc first
        if ((e.target as HTMLElement).dataset?.ownEsc) return
        e.preventDefault()
        close.current()
        return
      }
      if (e.key !== 'Tab' || !card.current) return
      const f = [...card.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((x) => x.offsetParent !== null)
      if (!f.length) return
      const a = f[0]
      const z = f[f.length - 1]
      if (!card.current.contains(document.activeElement)) {
        e.preventDefault()
        a.focus()
      } else if (e.shiftKey && document.activeElement === a) {
        e.preventDefault()
        z.focus()
      } else if (!e.shiftKey && document.activeElement === z) {
        e.preventDefault()
        a.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [initialFocus])

  return createPortal(
    <div className={styles.scrim} onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <motion.div
        ref={card}
        className={`${styles.card} ${className}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        initial={reduced ? false : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduced ? 0 : 0.28, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className={styles.inner}>{children}</div>
      </motion.div>
    </div>,
    document.body,
  )
}
