import type { ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import styles from './Expand.module.css'

type Props = { open: boolean; id: string; children: ReactNode; className?: string }

/** Content that opens in place: grows to its height, or just fades in with reduced motion. */
export function Expand({ open, id, children, className }: Props) {
  const reduced = useReducedMotion()
  const shut = reduced ? { opacity: 0 } : { height: 0, opacity: 0 }
  return (
    <div id={id} className={className}>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="open"
            className={styles.clip}
            initial={shut}
            animate={reduced ? { opacity: 1 } : { height: 'auto', opacity: 1 }}
            exit={shut}
            transition={{ duration: reduced ? 0.15 : 0.4, ease: [0.22, 1, 0.36, 1] }}
          >
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

type MoreProps = {
  open: boolean
  controls: string
  onToggle: () => void
  children?: ReactNode
  className?: string
}

/** The small rose "show more / show less" text button with a dashed underline. */
export function MoreButton({ open, controls, onToggle, children, className = '' }: MoreProps) {
  return (
    <button
      type="button"
      className={`${styles.more} ${className}`}
      aria-expanded={open}
      aria-controls={controls}
      onClick={onToggle}
    >
      {children ?? (open ? 'show less' : 'show more')}
    </button>
  )
}
