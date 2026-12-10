import { motion } from 'framer-motion'
import { useReveal } from '../../intro/reveal'
import styles from './ScrollCue.module.css'

/** A tiny "scroll" with a short hanging thread at the foot of the hero. */
export function ScrollCue({ delay = 0.7 }: { delay?: number }) {
  const reveal = useReveal()
  return (
    <motion.div className={styles.cue} aria-hidden="true" {...reveal(delay, { y: 0, duration: 0.6 })}>
      <span className={styles.word}>scroll</span>
      <span className={styles.thread} />
    </motion.div>
  )
}
