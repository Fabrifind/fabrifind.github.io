import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'framer-motion'
import type { Material } from '../../data/materials'
import { SwatchCard } from '../SwatchCard/SwatchCard'
import styles from './PinBoard.module.css'

export type BoardItem = { material: Material; label: string }

type Props = { items: BoardItem[]; label: string; headingLevel?: 'h2' | 'h3' }

/**
 * A straight grid of pinned swatch cards. When the order changes, each card
 * glides to its new place (FLIP via framer-motion layout) instead of jumping.
 */
export function PinBoard({ items, label, headingLevel = 'h3' }: Props) {
  const reduced = useReducedMotion()
  return (
    <LayoutGroup>
      <div className={styles.wrap}>
        <ul className={styles.board} aria-label={label}>
          <AnimatePresence initial={false} mode="popLayout">
            {items.map(({ material, label }) => (
              <motion.li
                key={material.id}
                layout={reduced ? false : 'position'}
                className={styles.slot}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{
                  layout: { type: 'spring', stiffness: 260, damping: 32, mass: 0.9 },
                  opacity: { duration: reduced ? 0.15 : 0.3 },
                }}
              >
                <SwatchCard material={material} label={label} as={headingLevel} />
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      </div>
    </LayoutGroup>
  )
}
