import { motion } from 'framer-motion'
import { useReveal } from '../../intro/reveal'
import styles from './HeroQuestion.module.css'

export function HeroQuestion({ id }: { id: string }) {
  const reveal = useReveal()
  return (
    <>
      <motion.h1 id={id} className={styles.question} {...reveal(0, { y: 12, duration: 0.5 })}>
        Hours of fabric searching, done in <em>minutes</em>.
      </motion.h1>
      <motion.p className={styles.lede} {...reveal(0.1, { y: 8, duration: 0.45 })}>
        Tell us about your garment, and we'll help you find the right fabric for it.
      </motion.p>
    </>
  )
}
