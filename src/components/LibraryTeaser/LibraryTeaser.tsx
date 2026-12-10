import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { config } from '../../config'
import { byId, type Material } from '../../data/materials'
import { PinBoard } from '../PinBoard/PinBoard'
import { PageHeading } from '../PageHeading/PageHeading'
import styles from './LibraryTeaser.module.css'

/** The one section under the landing hero: six cards from the library. */
export function LibraryTeaser() {
  const reduced = useReducedMotion()
  const items = config.landingMaterials
    .map(byId)
    .filter((m): m is Material => !!m)
    .map((m) => ({ material: m, label: m.family }))

  return (
    <motion.section
      className={styles.section}
      aria-labelledby="teaser-title"
      initial={reduced ? false : { opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -12% 0px' }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
    >
      <PageHeading id="teaser-title" script="a few to begin with" title="From the swatch library" />
      <div className={styles.board}>
        <PinBoard items={items} label="Six materials from the library" />
      </div>
      <Link to="/library" className={styles.more}>
        see the whole library <span aria-hidden="true">→</span>
      </Link>
    </motion.section>
  )
}
