import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { CloseIcon } from '../icons/icons'
import { usePriorities } from '../../discover/PrioritiesContext'
import { useMode } from '../../mode/ModeContext'
import { discoverHref } from '../../discover/url'
import styles from './GuidedModal.module.css'

const STEPS = [
  { key: 'type', q: 'What are you designing?', options: ['Dress', 'Shirt', 'Trousers', 'Jacket', 'Other'] },
  { key: 'feel', q: 'What should it feel like?', options: ['Lightweight', 'Flowing', 'Breathable', 'Structured', 'Soft'] },
  { key: 'priority', q: 'What matters most?', options: ['Sustainable', 'Affordable', 'Local'] },
] as const

type Answers = Partial<Record<(typeof STEPS)[number]['key'], string>>

export function GuidedModal({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate()
  const { priorities, defaults } = usePriorities()
  const { mode, dismissNote } = useMode()
  const [step, setStep] = useState(0)
  const [answers, setAnswers] = useState<Answers>({})
  const card = useRef<HTMLDivElement>(null)
  const current = STEPS[step]
  const last = step === STEPS.length - 1

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    return () => prev?.focus()
  }, [])

  // keep focus on the first choice of each step
  useEffect(() => {
    const id = window.setTimeout(
      () => card.current?.querySelector<HTMLElement>('[data-choice]')?.focus(),
      30,
    )
    return () => clearTimeout(id)
  }, [step])

  const choose = (v: string) => {
    setAnswers((a) => ({ ...a, [current.key]: v }))
    if (!last) window.setTimeout(() => setStep((s) => s + 1), 220)
  }

  const finish = () => {
    const search: Record<string, string> = {}
    STEPS.forEach((s) => answers[s.key] && (search[s.key] = answers[s.key]!.toLowerCase()))
    // the guided "what matters most" answer leans on that slider
    const p = { ...priorities }
    if (search.priority === 'sustainable') p.sustainability = Math.max(p.sustainability, 90)
    if (search.priority === 'affordable') p.affordability = Math.max(p.affordability, 90)
    dismissNote()
    navigate(discoverHref(search, p, defaults, mode))
  }

  // simple focus trap + escape
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      onClose()
      return
    }
    if (e.key !== 'Tab' || !card.current) return
    const f = card.current.querySelectorAll<HTMLElement>('button:not([disabled])')
    if (!f.length) return
    const first = f[0]
    const lastEl = f[f.length - 1]
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault()
      lastEl.focus()
    } else if (!e.shiftKey && document.activeElement === lastEl) {
      e.preventDefault()
      first.focus()
    }
  }

  return (
    <motion.div
      className={styles.backdrop}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <motion.div
        ref={card}
        className={styles.card}
        role="dialog"
        aria-modal="true"
        aria-labelledby="guided-q"
        onKeyDown={onKeyDown}
        initial={{ opacity: 0, y: 14, rotate: -0.6 }}
        animate={{ opacity: 1, y: 0, rotate: 0 }}
        exit={{ opacity: 0, y: 8 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      >
        <button type="button" className={styles.close} onClick={onClose} aria-label="Close">
          <CloseIcon />
        </button>

        <p className={styles.count} aria-live="polite">
          {step + 1} of {STEPS.length}
        </p>

        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -12 }}
            transition={{ duration: 0.22 }}
          >
            <h2 id="guided-q" className={styles.q}>
              {current.q}
            </h2>
            <div className={styles.choices} role="group" aria-labelledby="guided-q">
              {current.options.map((o) => (
                <button
                  key={o}
                  type="button"
                  data-choice
                  className={styles.choice}
                  aria-pressed={answers[current.key] === o}
                  onClick={() => choose(o)}
                >
                  {o}
                </button>
              ))}
            </div>
          </motion.div>
        </AnimatePresence>

        <div className={styles.footer}>
          {step > 0 ? (
            <button type="button" className={styles.back} onClick={() => setStep((s) => s - 1)}>
              ← back
            </button>
          ) : (
            <span />
          )}
          {last && (
            <button
              type="button"
              className={styles.go}
              disabled={!answers.priority}
              onClick={finish}
            >
              show me materials →
            </button>
          )}
        </div>
      </motion.div>
    </motion.div>
  )
}
