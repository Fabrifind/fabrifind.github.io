import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { MODES } from '../config/modes'
import { useMode } from '../mode/ModeContext'
import { usePriorities } from '../discover/PrioritiesContext'
import { FabricSwatch } from '../components/FabricSwatch/FabricSwatch'
import { PriorityControls } from '../components/PriorityControls/PriorityControls'
import { CloseIcon } from '../components/icons/icons'
import type { Pick } from './pick'
import type { GarmentDef } from '../tryon/garments'
import styles from './PickStrip.module.css'

type Props = {
  pick: Pick
  reduced: boolean
  /** the current chapter's garments, when it has several */
  garments?: GarmentDef[]
  activeGarment?: string | null
  onGarment?: (id: string | null) => void
}

/**
 * Fabrifind's pick as a slim strip under the table rows: one line (pick + why in a sentence),
 * opening in place to the reasons, trade-off, alternatives and what it was based on.
 */
export function PickStrip({ pick, reduced, garments = [], activeGarment = null, onGarment }: Props) {
  const [why, setWhy] = useState(false)
  // the details clip only while their height animates, so the popover can spill out once open
  const [sliding, setSliding] = useState(false)
  const [open, setOpen] = useState(false)
  const link = useRef<HTMLButtonElement>(null)
  const close = useCallback(() => setOpen(false), [])
  const m = pick.material
  // a new pick swaps in at once and fades up, so the text can never lag behind the sliders
  const sig = [m.id, pick.headline].join('|')
  const detailSig = [...pick.reasons, pick.tradeOff, ...pick.instead, pick.basedOn].join('|')
  const fade = { initial: reduced ? false : { opacity: 0.25 }, animate: { opacity: 1 }, transition: { duration: reduced ? 0 : 0.22 } } as const

  return (
    <section className={styles.strip} aria-labelledby="pick-title">
      <p className="visually-hidden" aria-live="polite">
        Fabrifind’s pick: {m.name}. {pick.headline}
      </p>

      <div className={styles.bar}>
        <motion.div key={sig} className={styles.summary} {...fade}>
          <div className={styles.who}>
            <h2 id="pick-title" className={styles.label}>
              Fabrifind’s pick
            </h2>
            <FabricSwatch id={m.id} pinked={false} className={styles.thumb} />
            <span className={styles.name}>{m.name}</span>
          </div>
          <span className={styles.headline}>{pick.headline}</span>
        </motion.div>
        <button
          type="button"
          className={styles.toggle}
          aria-expanded={why}
          aria-controls="pick-why"
          onClick={() => setWhy((w) => !w)}
        >
          {why ? 'show less' : 'show why'} <span aria-hidden="true">{why ? '↑' : '↓'}</span>
        </button>
      </div>

      <AnimatePresence initial={false}>
        {why && (
          <motion.div
            key="why"
            id="pick-why"
            className={styles.why}
            style={{ overflow: sliding ? 'hidden' : 'visible' }}
            initial={reduced ? false : { height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={reduced ? { height: 0, opacity: 0, transition: { duration: 0 } } : { height: 0, opacity: 0 }}
            transition={{ duration: reduced ? 0 : 0.3, ease: [0.22, 1, 0.36, 1] }}
            onAnimationStart={() => setSliding(true)}
            onAnimationComplete={() => setSliding(false)}
          >
            <motion.div key={detailSig} className={styles.whyInner} {...fade}>
              {pick.reasons.length > 0 && (
                <ul className={styles.reasons}>
                  {pick.reasons.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              )}
              {pick.tradeOff && (
                <p className={styles.line}>
                  <span className={styles.key}>Trade-off:</span> {pick.tradeOff}
                </p>
              )}
              {pick.instead.length > 0 && (
                <p className={styles.line}>
                  <span className={styles.key}>Choose instead:</span> {pick.instead.join(' · ')}
                </p>
              )}
              <p className={styles.based}>based on: {pick.basedOn}</p>
            </motion.div>
            {garments.length > 1 && onGarment && (
              <div className={styles.forRow} role="group" aria-label="Pick for a garment from your chapter">
                <span className={styles.forLabel}>for:</span>
                {garments.map((g, i) => (
                  <span key={g.id} className={styles.forItem}>
                    {i > 0 && <span aria-hidden="true">·</span>}
                    <button
                      type="button"
                      className={styles.forChip}
                      aria-pressed={activeGarment === g.id}
                      onClick={() => onGarment(activeGarment === g.id ? null : g.id)}
                    >
                      {g.name.toLowerCase()}
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className={styles.changeWrap}>
              <button
                ref={link}
                type="button"
                className={styles.change}
                aria-expanded={open}
                aria-controls={open ? 'pick-matters' : undefined}
                onClick={() => setOpen((o) => !o)}
              >
                change what matters <span aria-hidden="true">✦</span>
              </button>
              <AnimatePresence>{open && <MattersPopover anchor={link} onClose={close} reduced={reduced} />}</AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}

const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'

/** The pearl sliders in a small card over the table. Focus stays inside while it's open. */
function MattersPopover({
  anchor,
  onClose,
  reduced,
}: {
  anchor: RefObject<HTMLButtonElement>
  onClose: () => void
  reduced: boolean
}) {
  const { priorities, setPriorities, reset } = usePriorities()
  const { mode } = useMode()
  const card = useRef<HTMLDivElement>(null)

  // first slider gets focus once, on open
  useEffect(() => {
    card.current?.querySelector<HTMLElement>('input')?.focus({ preventScroll: true })
  }, [])

  useEffect(() => {
    const dismiss = () => {
      onClose()
      anchor.current?.focus()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        dismiss()
        return
      }
      if (e.key !== 'Tab' || !card.current) return
      const f = [...card.current.querySelectorAll<HTMLElement>(FOCUSABLE)]
      if (!f.length) return
      const first = f[0]
      const last = f[f.length - 1]
      if (!card.current.contains(document.activeElement)) {
        e.preventDefault()
        first.focus()
      } else if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node
      if (!card.current?.contains(t) && !anchor.current?.contains(t)) onClose()
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onDown)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onDown)
    }
  }, [onClose, anchor])

  return (
    <motion.div
      ref={card}
      id="pick-matters"
      className={styles.popover}
      role="dialog"
      aria-modal="true"
      aria-labelledby="pick-matters-title"
      initial={reduced ? false : { opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduced ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, y: -4 }}
      transition={{ duration: reduced ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
    >
      <button
        type="button"
        className={styles.close}
        aria-label="Close"
        onClick={() => {
          onClose()
          anchor.current?.focus()
        }}
      >
        <CloseIcon size={16} />
      </button>
      <h3 id="pick-matters-title" className={styles.popTitle}>
        what matters to me
      </h3>
      <PriorityControls value={priorities} onChange={setPriorities} onReset={reset} />
      <div className={styles.foot}>
        <button type="button" className={styles.reset} onClick={reset}>
          reset to {MODES[mode].short} defaults
        </button>
        <span className={styles.footNote}>shared with your results</span>
      </div>
    </motion.div>
  )
}
