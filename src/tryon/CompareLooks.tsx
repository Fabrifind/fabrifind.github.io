import { useEffect, useRef, type KeyboardEvent } from 'react'
import { motion } from 'framer-motion'
import { CloseIcon } from '../components/icons/icons'
import { byId } from '../data/materials'
import { useIntro } from '../intro/IntroProvider'
import { FitNote } from './FitNote'
import { garmentById } from './garments'
import { LookFigure } from './LookFigure'
import { dyeName, type Look } from './looks'
import { lookName } from './PinnedLooks'
import styles from './CompareLooks.module.css'

/** Two pinned looks side by side, same model, each with its fit note: a calm magazine spread. */
export function CompareLooks({ looks, onClose }: { looks: Look[]; onClose: () => void }) {
  const { reducedMotion } = useIntro()
  const card = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    card.current?.querySelector<HTMLElement>('button')?.focus()
    return () => prev?.focus()
  }, [])

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      onClose()
      return
    }
    if (e.key !== 'Tab' || !card.current) return
    const f = card.current.querySelectorAll<HTMLElement>('button, a[href]')
    if (!f.length) return
    const first = f[0]
    const last = f[f.length - 1]
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }

  return (
    <motion.div
      className={styles.backdrop}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: reducedMotion ? 0 : 0.25 }}
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <motion.div
        ref={card}
        className={styles.spread}
        role="dialog"
        aria-modal="true"
        aria-labelledby="compare-looks-title"
        onKeyDown={onKeyDown}
        initial={{ opacity: 0, y: reducedMotion ? 0 : 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reducedMotion ? 0 : 0.35, ease: [0.22, 1, 0.36, 1] }}
      >
        <button type="button" className={styles.close} onClick={onClose} aria-label="Close">
          <CloseIcon />
        </button>
        <p className={styles.script}>side by side</p>
        <h2 id="compare-looks-title" className={styles.title}>
          Two looks
        </h2>
        <div className={styles.pages}>
          {looks.map((l, i) => (
            <figure key={i} className={styles.page}>
              <div className={styles.frame}>
                <LookFigure look={l} className={styles.figure} title={lookName(l)} />
              </div>
              <figcaption className={styles.caption}>
                <span className={styles.number}>{i === 0 ? 'i.' : 'ii.'}</span>
                <FitNote
                  garment={garmentById(l.garment)}
                  material={l.fabric ? byId(l.fabric) ?? null : null}
                  dyeName={l.dye ? dyeName(l.dye) : null}
                  compact
                />
              </figcaption>
            </figure>
          ))}
        </div>
      </motion.div>
    </motion.div>
  )
}
