import { forwardRef } from 'react'
import { motion, type MotionValue } from 'framer-motion'
import wordmark from '../../assets/brand/fabrifind-wordmark.png'
import styles from './FabricLabel.module.css'

type Props = {
  /** 1 = full woven label, 0 = plain wordmark */
  deco?: MotionValue<number> | number
}

/** The Fabrifind wordmark on a woven label sewn onto the blind. */
export const FabricLabel = forwardRef<HTMLSpanElement, Props>(function FabricLabel(
  { deco = 1 },
  textRef,
) {
  return (
    <div className={styles.label}>
      <motion.div className={styles.cloth} style={{ opacity: deco }} aria-hidden="true">
        <span className={`${styles.corner} ${styles.tl}`} />
        <span className={`${styles.corner} ${styles.tr}`} />
        <span className={`${styles.corner} ${styles.bl}`} />
        <span className={`${styles.corner} ${styles.br}`} />
      </motion.div>
      <span ref={textRef} className={styles.text}>
        <img src={wordmark} alt="" draggable={false} />
      </span>
    </div>
  )
})
