import { motion } from 'framer-motion'
import { useReveal } from '../../intro/reveal'
import { chipsFor } from '../../config/modes'
import { useMode } from '../../mode/ModeContext'
import styles from './ExampleChips.module.css'

export function ExampleChips({ onPick, baseDelay }: { onPick: (v: string) => void; baseDelay: number }) {
  const reveal = useReveal()
  // the current mode's briefs lead, then all the shared ones (config/modes.ts)
  const examples = chipsFor(useMode().mode)
  return (
    <ul className={styles.chips} aria-label="Examples">
      {examples.map((ex, i) => (
        <motion.li key={ex} {...reveal(baseDelay + i * 0.08, { y: 6, duration: 0.32 })}>
          <button type="button" className={styles.chip} onClick={() => onPick(ex)}>
            {ex}
          </button>
        </motion.li>
      ))}
    </ul>
  )
}
