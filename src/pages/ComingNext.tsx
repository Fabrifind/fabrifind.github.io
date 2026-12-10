import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useReveal } from '../intro/reveal'
import { NeedleIcon } from '../components/icons/icons'
import styles from './ComingNext.module.css'

type Props = { title: string; children?: React.ReactNode; /** room for swatch cards */ wide?: boolean }

/** Placeholder for routes that aren't built yet, in the same paper style. */
export function ComingNext({ title, children, wide = false }: Props) {
  const reveal = useReveal()
  return (
    <section className={styles.page}>
      <motion.div className={`${styles.card} ${wide ? styles.wide : ''}`} {...reveal(0, { y: 10 })}>
        <span className={styles.icon}>
          <NeedleIcon />
        </span>
        <p className={styles.script}>coming next</p>
        <h1 className={styles.title}>{title}</h1>
        {children}
        <Link to="/" className={styles.back}>
          ← back to the question
        </Link>
      </motion.div>
    </section>
  )
}
