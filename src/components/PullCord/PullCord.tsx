import { useRef, type PointerEvent } from 'react'
import { animate, motion, useMotionValue, useTransform } from 'framer-motion'
import { useIntro } from '../../intro/IntroProvider'
import styles from './PullCord.module.css'

const CORD_LENGTH = 3000 // drawn long; everything above the viewport is simply off-screen

/** Twisted off-white cord with a turned wooden acorn. Also the "Replay curtain" button. */
export function PullCord() {
  const { mv, dims, replay, stage, reducedMotion } = useIntro()
  const drag = useMotionValue(0)
  const y = useTransform(() => mv.acornY.get() + drag.get())
  const cordY = useTransform(y, (v) => v - CORD_LENGTH)

  const start = useRef<number | null>(null)
  const moved = useRef(false)

  const onPointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (stage !== 'done') return
    start.current = e.clientY
    moved.current = false
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const onPointerMove = (e: PointerEvent<HTMLButtonElement>) => {
    if (start.current === null) return
    const dy = e.clientY - start.current
    if (Math.abs(dy) > 5) moved.current = true
    // a little resistance, like a weighted cord
    drag.set(Math.min(90, Math.max(0, dy * 0.6)))
  }
  const onPointerUp = () => {
    if (start.current === null) return
    start.current = null
    const pulled = drag.get() > 34
    animate(drag, 0, { type: 'spring', stiffness: 260, damping: 14 })
    if (moved.current && pulled) replay()
  }
  const onClick = () => {
    if (moved.current) {
      moved.current = false
      return
    }
    replay()
  }

  // On phones the cord is only part of the opening: once the blind is up it fades away,
  // so it never sits over the headline.
  const hidden = dims.mobile && stage === 'done'

  return (
    <div className={`${styles.layer} ${hidden ? styles.hidden : ''}`}>
      <div className={styles.root} style={{ left: dims.cordX }}>
        <motion.div className={styles.swing} style={{ rotate: mv.cordRot }}>
          <motion.div
            className={styles.cord}
            style={{ y: cordY, height: CORD_LENGTH, scaleX: mv.cordThin }}
          />
          <motion.button
            type="button"
            className={`${styles.pull} ${reducedMotion ? '' : styles.wiggly}`}
            style={{ y }}
            aria-label="Replay curtain"
            title="Replay curtain"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onClick={onClick}
          >
            <Acorn />
          </motion.button>
        </motion.div>
      </div>
    </div>
  )
}

function Acorn() {
  return (
    <svg className={styles.acorn} width="22" height="40" viewBox="0 0 22 40" aria-hidden="true">
      <defs>
        <linearGradient id="acorn-body" x1="0" x2="1">
          <stop offset="0" stopColor="var(--acorn-body-left)" />
          <stop offset="0.38" stopColor="var(--acorn-body-shine)" />
          <stop offset="1" stopColor="var(--acorn-body-right)" />
        </linearGradient>
        <linearGradient id="acorn-cap" x1="0" x2="1">
          <stop offset="0" stopColor="var(--acorn-cap-left)" />
          <stop offset="0.4" stopColor="var(--acorn-cap-shine)" />
          <stop offset="1" stopColor="var(--acorn-cap-right)" />
        </linearGradient>
      </defs>
      {/* knot where the cord enters */}
      <ellipse cx="11" cy="3" rx="2.4" ry="2" fill="var(--acorn-knot)" />
      {/* cap */}
      <path d="M5 11 C5 6.5 7.6 4.4 11 4.4 C14.4 4.4 17 6.5 17 11 Z" fill="url(#acorn-cap)" />
      <path d="M5.6 9 H16.4 M6.4 7 H15.6" stroke="var(--acorn-ridge)" strokeWidth="0.6" opacity="0.7" />
      <rect x="4.2" y="10.4" width="13.6" height="2.4" rx="1.2" fill="var(--acorn-band)" />
      {/* teardrop body */}
      <path
        d="M5 12.6 C3.6 18 4.4 26 8.2 32.6 C9.2 34.4 10 36 11 37.6 C12 36 12.8 34.4 13.8 32.6 C17.6 26 18.4 18 17 12.6 Z"
        fill="url(#acorn-body)"
      />
      {/* wood grain */}
      <path d="M8 15 C7.4 21 8.2 27 10.2 33" stroke="var(--acorn-grain)" strokeWidth="0.5" fill="none" opacity="0.8" />
      <path d="M14.4 15 C15 21 14.2 27 12.4 32.4" stroke="var(--acorn-grain)" strokeWidth="0.5" fill="none" opacity="0.6" />
      {/* highlight */}
      <ellipse cx="8.6" cy="19" rx="1.3" ry="3.6" fill="var(--paper)" opacity="0.85" />
    </svg>
  )
}
