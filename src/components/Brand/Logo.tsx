import { motion, type MotionStyle, type MotionValue } from 'framer-motion'
import lockupSvg from '../../assets/brand/fabrifind-lockup.svg'
import markSvg from '../../assets/brand/fabrifind-mark.svg'
import wordmarkSvg from '../../assets/brand/fabrifind-wordmark.svg'
import styles from './Logo.module.css'

/*
 * The Fabrifind logo files (src/assets/brand/: the swirl traced from the logo board, the name from its own file) used
 * as masks: the drawing gives the shape, the colour comes from a token
 * (--accent, or white on burgundy). Nothing here redraws the logo.
 */

/** Where the swirl and the name sit inside the lockup (fractions of its box), measured from the board. */
export const LOCKUP = {
  ratio: 717.25 / 196,
  mark: { x: 0, y: 0, w: 0.2663, h: 1 },
  word: { x: 0.3541, y: 0.1779, w: 0.6459, h: 0.7034 },
}
export const MARK_RATIO = 143 / 137
export const WORDMARK_RATIO = 692 / 206

type Tone = 'accent' | 'white'

const masked = (src: string): MotionStyle => ({
  WebkitMaskImage: `url("${src}")`,
  maskImage: `url("${src}")`,
})

type LockupProps = {
  className?: string
  /** 0 = accent, 1 = white. A number or a motion value, so it can change colour while moving. */
  white?: number | MotionValue<number>
  /** how much of the name shows (0–1) */
  name?: number | MotionValue<number>
  /** how much of the swirl shows (0–1) */
  mark?: number | MotionValue<number>
  layoutId?: string
  /** decorative copies (next to a written name) are hidden from screen readers */
  decorative?: boolean
}

/**
 * The primary lockup: swirl + Fabrifind. Two stacked copies of the same file,
 * one accent and one white, crossfade to change colour. The name half can fade on its own.
 * Size it with a height; the width follows.
 */
export function Lockup({ className, white = 0, name = 1, mark = 1, layoutId, decorative = true }: LockupProps) {
  const layer = (tone: Tone) => (
    <>
      {/* the swirl half */}
      <motion.span
        className={`${styles.fill} ${styles[tone]} ${styles.markHalf}`}
        style={{ ...masked(lockupSvg), opacity: mark }}
      />
      {/* the name half */}
      <motion.span
        className={`${styles.fill} ${styles[tone]} ${styles.nameHalf}`}
        style={{ ...masked(lockupSvg), opacity: name }}
      />
    </>
  )
  return (
    <motion.span
      layoutId={layoutId}
      className={`${styles.lockup} ${className ?? ''}`}
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : 'Fabrifind'}
      aria-hidden={decorative || undefined}
      transition={{ layout: { duration: 0.55, ease: [0.65, 0, 0.35, 1] } }}
    >
      <span className={styles.layer}>{layer('accent')}</span>
      <motion.span className={styles.layer} style={{ opacity: white }}>
        {layer('white')}
      </motion.span>
    </motion.span>
  )
}

/** The swirl on its own (the standalone monogram). Size it with a height. */
export function Mark({
  className,
  tone = 'accent',
  style,
}: {
  className?: string
  tone?: Tone
  style?: MotionStyle
}) {
  return (
    <motion.span
      className={`${styles.mark} ${styles[tone]} ${className ?? ''}`}
      style={{ ...masked(markSvg), ...style }}
      aria-hidden="true"
    />
  )
}

/** The name on its own (the Fabrifind name file). Size it with a height. */
export function WordmarkImage({ className, tone = 'accent' }: { className?: string; tone?: Tone }) {
  return (
    <span
      className={`${styles.wordmark} ${styles[tone]} ${className ?? ''}`}
      style={masked(wordmarkSvg) as React.CSSProperties}
      aria-hidden="true"
    />
  )
}
