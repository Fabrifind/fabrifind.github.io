import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import {
  animate,
  motion,
  useAnimationControls,
  useAnimationFrame,
  useMotionValue,
  useTransform,
} from 'framer-motion'
import { Lockup, Mark, LOCKUP, MARK_RATIO } from '../components/Brand/Logo'
import {
  CARE_OPTIONS,
  MAX_CARES,
  QTY_OPTIONS,
  ROLE_OPTIONS,
  WORKING_OPTIONS,
  getTag,
  tagRows,
  type Care,
  type Option,
  type Qty,
  type Role,
} from './tag'
import { FORM_MS, useWelcome } from './WelcomeContext'
import styles from './SwatchTag.module.css'

/** one full turn of the swirl on the tag front, in ms */
const TURN_MS = 12000
const QUESTIONS = 4
const SUMMARY = QUESTIONS + 1
/** the lockup's width on the tag during the hand-off, px */
const FORM_W = 280

type Draft = { role: Role | null; working: string | null; cares: Care[]; qty: Qty | null }

/**
 * The welcome swatch tag: hangs from a pin over the blurred landing, asks four
 * questions, and hands the logo to the header when it's done (WelcomeContext).
 */
export function SwatchTag() {
  const { phase, startStep, finish, reducedMotion } = useWelcome()
  const [step, setStep] = useState(startStep)
  const [draft, setDraft] = useState<Draft>(() => {
    const t = getTag()
    return { role: t.role, working: t.working, cares: t.cares, qty: t.qty }
  })
  const [nudge, setNudge] = useState('')
  const forming = phase === 'forming'
  const dialog = useRef<HTMLDivElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)

  /* ── the swirl turns slowly and never stops, until the hand-off settles it upright ── */
  const spin = useMotionValue(0)
  useAnimationFrame((_, delta) => {
    if (reducedMotion || forming) return
    spin.set((spin.get() + (delta / TURN_MS) * 360) % 360)
  })
  const nameIn = useMotionValue(0)
  const markSwap = useMotionValue(0) // 0: the standalone swirl, 1: the lockup's own swirl
  const whiteToAccent = useMotionValue(1)
  const standaloneOpacity = useTransform(markSwap, (v) => 1 - v)

  useEffect(() => {
    if (!forming) return
    const s = FORM_MS / 1000
    const settle = Math.ceil(spin.get() / 360) * 360 || 360
    const runs = [
      animate(spin, spin.get() < 1 ? 0 : settle, { duration: s * 0.62, ease: [0.22, 1, 0.36, 1] }),
      animate(nameIn, 1, { duration: s * 0.45, delay: s * 0.22, ease: 'easeOut' }),
      animate(markSwap, 1, { duration: s * 0.2, delay: s * 0.62 }),
      animate(whiteToAccent, 0, { duration: s * 0.45, delay: s * 0.5, ease: 'easeInOut' }),
    ]
    return () => runs.forEach((r) => r.stop())
  }, [forming, spin, nameIn, markSwap, whiteToAccent])

  /* ── a gentle swing on its thread each time the step changes ── */
  const swing = useAnimationControls()
  useEffect(() => {
    if (reducedMotion) return
    swing.start({
      rotate: [0, 3.2, -2.2, 1.1, -0.4, 0],
      transition: { duration: 1.3, ease: 'easeInOut' },
    })
  }, [step, swing, reducedMotion])

  // each step's heading takes focus, so screen readers hear the new question
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    setNudge('')
  }, [step])

  // keep the keyboard inside the tag; Escape skips
  const onKeyDown = (e: KeyboardEvent) => {
    if (forming) return
    if (e.key === 'Escape') {
      e.preventDefault()
      finish(null)
      return
    }
    if (e.key !== 'Tab' || !dialog.current) return
    const items = [...dialog.current.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled)')]
    if (!items.length) return
    const first = items[0]
    const last = items[items.length - 1]
    if (e.shiftKey && (document.activeElement === first || document.activeElement === heading.current)) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }

  const answered =
    step === 1 ? !!draft.role : step === 2 ? !!draft.working : step === 3 ? true : step === 4 ? !!draft.qty : true

  const next = () => {
    if (!answered) {
      setNudge(step === 2 ? 'Pick the closest one to continue.' : 'Pick one to continue.')
      return
    }
    setStep((s) => Math.min(SUMMARY, s + 1))
  }
  const back = () => setStep((s) => Math.max(0, s - 1))
  const done = () => finish(draft)
  const skip = () => finish(null)

  const front = step === 0
  const titleId = 'swatch-tag-title'

  return (
    <div className={styles.overlay}>
      <div className={styles.stage}>
        <motion.div
          className={styles.lift}
          initial={reducedMotion ? false : { y: -60, opacity: 0 }}
          animate={
            forming
              ? { y: -70, opacity: 0, transition: { duration: (FORM_MS / 1000) * 0.45, delay: (FORM_MS / 1000) * 0.5, ease: [0.55, 0, 0.6, 1] } }
              : { y: 0, opacity: 1, transition: { duration: 0.7, ease: [0.22, 1, 0.36, 1] } }
          }
        >
          <motion.div className={styles.swing} animate={swing}>
            <span className={styles.pin} aria-hidden="true" />
            <span className={styles.thread} aria-hidden="true" />
            <div
              ref={dialog}
              className={`${styles.tag} ${front || forming ? styles.front : styles.paper}`}
              role="dialog"
              aria-modal="true"
              aria-labelledby={titleId}
              onKeyDown={onKeyDown}
            >
              <span className={styles.hole} aria-hidden="true" />
              <motion.div
                className={styles.content}
                key={step}
                initial={reducedMotion ? false : { opacity: 0, y: 6 }}
                animate={forming ? { opacity: 0, transition: { duration: 0.15 } } : { opacity: 1, y: 0 }}
                transition={{ duration: 0.3, ease: 'easeOut' }}
              >
                {front ? (
                  <Front
                    titleId={titleId}
                    headingRef={heading}
                    spin={spin}
                    onStart={() => setStep(1)}
                    onSkip={skip}
                  />
                ) : (
                  <div className={styles.card}>
                    {step <= QUESTIONS && (
                      <div className={styles.topRow}>
                        <ol className={styles.dots} aria-label={`Question ${step} of ${QUESTIONS}`}>
                          {Array.from({ length: QUESTIONS }, (_, i) => (
                            <li
                              key={i}
                              className={`${styles.dot} ${i + 1 === step ? styles.dotNow : ''} ${i + 1 < step ? styles.dotDone : ''}`}
                            />
                          ))}
                        </ol>
                        <button type="button" className={styles.skipLink} onClick={skip}>
                          Skip for now
                        </button>
                      </div>
                    )}

                    {step === 1 && (
                      <Question
                        n={1}
                        titleId={titleId}
                        headingRef={heading}
                        title="Who are you designing as?"
                        hint="This changes what we show first."
                        options={ROLE_OPTIONS}
                        value={draft.role ? [draft.role] : []}
                        onPick={(v) =>
                          setDraft((d) => ({ ...d, role: v as Role, working: d.role === v ? d.working : null }))
                        }
                      />
                    )}
                    {step === 2 && (
                      <Question
                        n={2}
                        titleId={titleId}
                        headingRef={heading}
                        title="What are you working on?"
                        hint="Pick the closest one."
                        options={WORKING_OPTIONS[draft.role ?? 'exploring']}
                        value={draft.working ? [draft.working] : []}
                        onPick={(v) => setDraft((d) => ({ ...d, working: v }))}
                      />
                    )}
                    {step === 3 && (
                      <Question
                        n={3}
                        titleId={titleId}
                        headingRef={heading}
                        title="What matters most to you?"
                        hint={`Pick up to ${MAX_CARES}.`}
                        multi
                        options={CARE_OPTIONS}
                        value={draft.cares}
                        onPick={(v) =>
                          setDraft((d) => {
                            const c = v as Care
                            if (d.cares.includes(c)) return { ...d, cares: d.cares.filter((x) => x !== c) }
                            if (d.cares.length >= MAX_CARES) return d
                            return { ...d, cares: [...d.cares, c] }
                          })
                        }
                      />
                    )}
                    {step === 4 && (
                      <Question
                        n={4}
                        titleId={titleId}
                        headingRef={heading}
                        title="How much fabric do you usually need?"
                        hint="We show sellers who can supply it."
                        options={QTY_OPTIONS}
                        value={draft.qty ? [draft.qty] : []}
                        onPick={(v) => setDraft((d) => ({ ...d, qty: v as Qty }))}
                      />
                    )}
                    {step === SUMMARY && (
                      <Summary titleId={titleId} headingRef={heading} draft={draft} onChange={() => setStep(1)} />
                    )}

                    <p className={styles.nudge} aria-live="polite">
                      {nudge}
                    </p>

                    <div className={styles.navRow}>
                      <button type="button" className={styles.back} onClick={back}>
                        <span aria-hidden="true">←</span> Back
                      </button>
                      {step === SUMMARY ? (
                        <button type="button" className={styles.next} onClick={done}>
                          Start exploring <span aria-hidden="true">→</span>
                        </button>
                      ) : (
                        <button type="button" className={styles.next} onClick={next}>
                          {step === QUESTIONS ? 'Finish' : (
                            <>
                              Next <span aria-hidden="true">→</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </motion.div>
            </div>
          </motion.div>
        </motion.div>

        {/* the hand-off: the lockup forms in the middle of the tag, then flies to the header */}
        {forming && (
          <div className={styles.formSlot} aria-hidden="true">
            <motion.div
              className={styles.formBox}
              style={{ width: FORM_W }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.15 }}
            >
              <Lockup layoutId="brand-lockup" className={styles.formLockup} white={whiteToAccent} name={nameIn} mark={markSwap} />
              <motion.span
                className={styles.formMark}
                style={{
                  left: `${LOCKUP.mark.x * 100}%`,
                  top: `${LOCKUP.mark.y * 100}%`,
                  height: `${LOCKUP.mark.h * 100}%`,
                  aspectRatio: `${MARK_RATIO}`,
                  opacity: standaloneOpacity,
                }}
              >
                <Mark tone="white" className={styles.formMarkInner} style={{ rotate: spin }} />
              </motion.span>
            </motion.div>
          </div>
        )}
      </div>
    </div>
  )
}

type HeadingRef = React.RefObject<HTMLHeadingElement>

function Front({
  titleId,
  headingRef,
  spin,
  onStart,
  onSkip,
}: {
  titleId: string
  headingRef: HeadingRef
  spin: ReturnType<typeof useMotionValue<number>>
  onStart: () => void
  onSkip: () => void
}) {
  return (
    <div className={styles.frontBody}>
      <Mark tone="white" className={styles.frontMark} style={{ rotate: spin }} />
      <h2 id={titleId} ref={headingRef} tabIndex={-1} className={styles.frontTitle}>
        Let's make <em>your tag.</em>
      </h2>
      <p className={styles.frontLine}>Four quick questions, so we show the fabrics and details that matter to you.</p>
      <p className={styles.careStrip}>
        Takes 30 seconds <span aria-hidden="true">·</span> Change it any time
      </p>
      <div className={styles.frontActions}>
        <button type="button" className={styles.start} onClick={onStart}>
          Start <span aria-hidden="true">→</span>
        </button>
        <button type="button" className={styles.frontSkip} onClick={onSkip}>
          Skip for now
        </button>
      </div>
    </div>
  )
}

function Question({
  n,
  titleId,
  headingRef,
  title,
  hint,
  options,
  value,
  onPick,
  multi = false,
}: {
  n: number
  titleId: string
  headingRef: HeadingRef
  title: string
  hint: string
  options: Option[]
  value: string[]
  onPick: (v: string) => void
  multi?: boolean
}) {
  const full = multi && value.length >= MAX_CARES
  const name = `tag-q${n}`
  return (
    <fieldset className={styles.question}>
      <p className={styles.kicker}>
        Question {n} of {QUESTIONS}
      </p>
      <legend className="visually-hidden">{title}</legend>
      <h2 id={titleId} ref={headingRef} tabIndex={-1} className={styles.qTitle}>
        {title}
      </h2>
      <p className={styles.hint}>
        {hint}
        {multi && (
          <span className={styles.count}>
            {' '}
            {value.length} of {MAX_CARES} picked
          </span>
        )}
      </p>
      <div className={styles.options}>
        {options.map((o) => {
          const on = value.includes(o.value)
          const disabled = full && !on
          return (
            <label
              key={o.value}
              className={`${styles.option} ${on ? styles.optionOn : ''} ${disabled ? styles.optionOff : ''}`}
            >
              <input
                className="visually-hidden"
                type={multi ? 'checkbox' : 'radio'}
                name={name}
                value={o.value}
                checked={on}
                disabled={disabled}
                onChange={() => onPick(o.value)}
              />
              <span className={styles.optionText}>
                <span className={styles.optionTitle}>{o.title}</span>
                <span className={styles.optionNote}>{o.note}</span>
              </span>
              <span className={`${styles.tick} ${multi ? styles.box : styles.radio}`} aria-hidden="true">
                {multi && on && (
                  <svg viewBox="0 0 12 12" width="12" height="12">
                    <path d="M2.5 6.2 5 8.6l4.6-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}

function Summary({
  titleId,
  headingRef,
  draft,
  onChange,
}: {
  titleId: string
  headingRef: HeadingRef
  draft: Draft
  onChange: () => void
}) {
  const rows = tagRows({ ...draft, done: true, skipped: false })
  return (
    <div className={styles.summary}>
      <p className={styles.kicker}>All done</p>
      <h2 id={titleId} ref={headingRef} tabIndex={-1} className={styles.qTitle}>
        Your Fabrifind tag
      </h2>
      <dl className={styles.label}>
        {rows.map((r) => (
          <div key={r.label} className={styles.labelRow}>
            <dt>{r.label}</dt>
            <dd>{r.value}</dd>
          </div>
        ))}
      </dl>
      <button type="button" className={styles.changeNote} onClick={onChange}>
        change any time
      </button>
    </div>
  )
}
