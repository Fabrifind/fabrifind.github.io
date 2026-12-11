import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react'
import { animate, useMotionValue, type AnimationPlaybackControls, type MotionValue } from 'framer-motion'
import { useLocation } from 'react-router-dom'
import { config } from '../config'
import { fabricMap, readDims, type Dims } from './geometry'

const SESSION_KEY = 'mf-intro-played'
/** a cord pull is a deliberate act, so the replay doesn't make you wait */
const REPLAY_HOLD = 300
const EASE_FLIP = [0.65, 0, 0.35, 1] as const

type Stage = 'closed' | 'rising' | 'done'

type IntroValues = {
  /** bottom edge of the pleated fabric, px from the top */
  b: MotionValue<number>
  acornY: MotionValue<number>
  cordRot: MotionValue<number>
  cordThin: MotionValue<number>
  labelX: MotionValue<number>
  labelY: MotionValue<number>
  labelScale: MotionValue<number>
  labelDeco: MotionValue<number>
  labelOpacity: MotionValue<number>
}

type IntroContextValue = {
  stage: Stage
  dims: Dims
  dimsRef: RefObject<Dims>
  mv: IntroValues
  /** question, nav links and the rest of the page are showing */
  contentVisible: boolean
  /** jump without animating (skip, repeat visit, reduced motion) */
  instant: boolean
  logoInNav: boolean
  reducedMotion: boolean
  labelTextRef: RefObject<HTMLSpanElement>
  navLogoRef: RefObject<HTMLSpanElement>
  replay: () => void
}

const IntroContext = createContext<IntroContextValue | null>(null)

export const useIntro = () => {
  const ctx = useContext(IntroContext)
  if (!ctx) throw new Error('useIntro must be used inside IntroProvider')
  return ctx
}

const readPlayed = () => {
  try {
    return window.sessionStorage.getItem(SESSION_KEY) === '1'
  } catch {
    return false
  }
}

const savePlayed = () => {
  try {
    window.sessionStorage.setItem(SESSION_KEY, '1')
  } catch {
    /* storage unavailable: the intro simply plays again next load */
  }
}

export function IntroProvider({ children }: { children: ReactNode }) {
  const [dims, setDims] = useState(readDims)
  const dimsRef = useRef(dims)
  dimsRef.current = dims

  const reducedMotion = useMemo(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    [],
  )
  // The opening only plays on the landing; arriving straight on any other page
  // (a shared results link, say) starts with the blind already gathered.
  const { pathname } = useLocation()
  // config.introBlind off (the welcome swatch tag replaced it): always start open, never play
  const [startsOpen] = useState(() => !config.introBlind || reducedMotion || readPlayed() || pathname !== '/')

  const mv: IntroValues = {
    b: useMotionValue(startsOpen ? dims.Gs : dims.L),
    acornY: useMotionValue(startsOpen ? dims.restY : dims.closedY),
    cordRot: useMotionValue(0),
    cordThin: useMotionValue(1),
    labelX: useMotionValue(0),
    labelY: useMotionValue(0),
    labelScale: useMotionValue(1),
    labelDeco: useMotionValue(1),
    labelOpacity: useMotionValue(0),
  }

  const [stage, setStage] = useState<Stage>(startsOpen ? 'done' : 'closed')
  const [contentVisible, setContentVisible] = useState(startsOpen)
  const [instant, setInstant] = useState(startsOpen)
  const [logoInNav, setLogoInNav] = useState(startsOpen)
  const stageRef = useRef(stage)
  stageRef.current = stage

  const labelTextRef = useRef<HTMLSpanElement>(null)
  const navLogoRef = useRef<HTMLSpanElement>(null)

  // Bookkeeping so skip/replay can cancel whatever is in flight.
  const runId = useRef(0)
  const running = useRef<AnimationPlaybackControls[]>([])
  const timers = useRef<number[]>([])
  const idle = useRef<AnimationPlaybackControls[]>([])
  const labelDetached = useRef(startsOpen)
  const lastSkip = useRef(0)

  const track = (c: AnimationPlaybackControls) => {
    running.current.push(c)
    return c
  }
  const at = (ms: number, fn: () => void) => {
    timers.current.push(window.setTimeout(fn, ms))
  }
  const cancelAll = () => {
    runId.current++
    running.current.forEach((c) => c.stop())
    running.current = []
    timers.current.forEach((t) => clearTimeout(t))
    timers.current = []
  }

  // The label rides on the fabric until it detaches.
  useEffect(() => {
    const follow = (b: number) => {
      if (labelDetached.current) return
      const d = dimsRef.current
      mv.labelY.set(fabricMap(b, d)(d.H / 2) - d.H / 2)
    }
    return mv.b.on('change', follow)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const stopIdle = useCallback(() => {
    idle.current.forEach((c) => c.stop())
    idle.current = []
  }, [])

  const startIdle = useCallback(() => {
    stopIdle()
    if (reducedMotion) return
    const d = dimsRef.current
    idle.current = [
      animate(mv.cordRot, [0, 1.5, 0, -1.5, 0], {
        duration: 4.6,
        ease: 'easeInOut',
        repeat: Infinity,
      }),
      animate(mv.b, [d.Gs, d.Gs + 1, d.Gs], {
        duration: 6,
        ease: 'easeInOut',
        repeat: Infinity,
      }),
    ]
    if (document.hidden) idle.current.forEach((c) => c.pause())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reducedMotion, stopIdle])

  const settle = useCallback(() => {
    cancelAll()
    const d = dimsRef.current
    mv.b.set(d.Gs)
    mv.acornY.set(d.restY)
    mv.cordRot.set(0)
    mv.cordThin.set(1)
    mv.labelOpacity.set(0)
    labelDetached.current = true
    setLogoInNav(true)
    setContentVisible(true)
    setStage('done')
    savePlayed()
    startIdle()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startIdle])

  const skip = useCallback(() => {
    if (stageRef.current === 'done') return
    lastSkip.current = performance.now()
    setInstant(true)
    settle()
  }, [settle])

  /** label lifts off the fabric and glides into the nav slot */
  const flipLabel = (duration: number) => {
    const from = labelTextRef.current?.getBoundingClientRect()
    const to = navLogoRef.current?.getBoundingClientRect()
    labelDetached.current = true
    if (!from || !to || from.width === 0) return
    const dx = to.left + to.width / 2 - (from.left + from.width / 2)
    const dy = to.top + to.height / 2 - (from.top + from.height / 2)
    const s = to.width / from.width
    const opts = { duration, ease: EASE_FLIP }
    track(animate(mv.labelX, mv.labelX.get() + dx, opts))
    track(animate(mv.labelY, mv.labelY.get() + dy, opts))
    track(animate(mv.labelScale, s, opts))
  }

  /**
   * The opening sequence, from a closed blind. `hold` is how long it rests
   * closed before the cord is tugged. The cord, label and question are timed
   * against the rise, so they stretch with config.riseDuration.
   */
  const play = useCallback((hold: number) => {
    cancelAll()
    stopIdle()
    const id = runId.current
    const d = dimsRef.current
    const alive = () => id === runId.current
    const rise = config.riseDuration * 1000
    const k = rise / 1500 // 1 = the brief's original 1.5s rise
    const flip = 700 * Math.sqrt(k)
    // ms after the hold ends
    const after = (ms: number, fn: () => void) => at(hold + ms, fn)
    const T = {
      tug: 0,
      rise: 200,
      acorn: 300,
      label: 200 + 800 * k,
      content: 200 + 1300 * k,
      swing: 200 + 1300 * k,
    }

    setStage('closed')
    setInstant(false)
    setContentVisible(false)
    setLogoInNav(false)
    labelDetached.current = false
    mv.b.set(d.L)
    mv.acornY.set(d.closedY)
    mv.cordRot.set(0)
    mv.labelX.set(0)
    mv.labelY.set(0)
    mv.labelScale.set(1)
    mv.labelDeco.set(1)
    // the crest settles into the fabric rather than appearing on it
    if (mv.labelOpacity.get() < 1) {
      track(animate(mv.labelOpacity, 1, { duration: Math.min(1.4, hold / 1000), ease: 'easeOut' }))
    }

    // an invisible hand tugs the cord
    after(T.tug, () => {
      track(animate(mv.acornY, d.closedY + 50, { duration: 0.3, ease: [0.55, 0, 0.9, 0.45] }))
      track(animate(mv.cordThin, [1, 0.78, 0.9], { duration: 0.5, ease: 'easeOut' }))
    })
    // the blind rises in gathers and settles with a soft bounce
    after(T.rise, () => {
      setStage('rising')
      // An eased tween rather than a spring: a long spring covers most of the
      // distance in its first second and then creeps. This lifts gently, rises
      // at an even pace, overshoots a few px (the pleats squash) and settles.
      track(
        animate(mv.b, [d.L, d.Gs - 5, d.Gs + 1.5, d.Gs], {
          duration: config.riseDuration,
          times: [0, 0.86, 0.94, 1],
          ease: [[0.42, 0, 0.38, 1], 'easeInOut', 'easeInOut'],
        }),
      )
      // as it lifts, the bow frame melts away and leaves the wordmark
      track(animate(mv.labelDeco, 0, { duration: (T.label - T.rise + flip * 0.25) / 1000, ease: 'easeInOut' }))
    })
    // the acorn keeps travelling, then the cord takes up and swings
    after(T.acorn, () => {
      track(
        animate(mv.acornY, [d.closedY + 50, d.closedY + 80, d.restY], {
          duration: (rise * 0.9) / 1000,
          times: [0, 0.28, 1],
          ease: ['easeOut', [0.45, 0, 0.15, 1]],
        }),
      )
      track(animate(mv.cordThin, 1, { duration: (rise * 0.8) / 1000, ease: 'easeOut' }))
    })
    after(T.swing, () => {
      track(
        animate(mv.cordRot, [0, 3.2, -2.1, 1.1, -0.4, 0], {
          duration: 1.6,
          ease: 'easeInOut',
        }),
      )
    })
    // the label detaches and becomes the nav logo
    after(T.label, () => flipLabel(flip / 1000))
    after(T.label + flip, () => {
      setLogoInNav(true)
      mv.labelOpacity.set(0)
    })
    // the question arrives
    after(T.content, () => setContentVisible(true))
    after(T.content + 600, () => {
      setStage('done')
      savePlayed()
    })
    after(T.swing + 1600, () => alive() && startIdle())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startIdle, stopIdle])

  /** Cord clicked: lower the blind, then raise it again. */
  const replay = useCallback(() => {
    if (stageRef.current !== 'done') return
    if (performance.now() - lastSkip.current < 450) return
    const d = dimsRef.current
    stopIdle()
    cancelAll()
    setStage('closed')

    if (reducedMotion) {
      // No movement: show the closed blind briefly, then the end state.
      mv.b.set(d.L)
      mv.acornY.set(d.closedY)
      mv.labelX.set(0)
      mv.labelY.set(0)
      mv.labelScale.set(1)
      mv.labelDeco.set(1)
      mv.labelOpacity.set(1)
      setLogoInNav(false)
      at(900, settle)
      return
    }

    setInstant(false)
    const lower = { duration: 0.9, ease: [0.65, 0, 0.35, 1] as const }
    track(animate(mv.b, d.L, lower))
    track(animate(mv.acornY, d.closedY, lower))
    track(animate(mv.cordRot, 0, { duration: 0.4 }))
    at(900, () => {
      setContentVisible(false)
      setInstant(true)
      setLogoInNav(false)
      labelDetached.current = false
      mv.labelX.set(0)
      mv.labelY.set(0)
      mv.labelScale.set(1)
      mv.labelDeco.set(1)
      track(animate(mv.labelOpacity, 1, { duration: 0.6, ease: 'easeOut' }))
    })
    at(1250, () => play(REPLAY_HOLD))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [play, settle, stopIdle, reducedMotion])

  // First load
  useEffect(() => {
    if (!config.introBlind) return
    if (startsOpen) startIdle()
    else play(config.introHold)
    return () => {
      cancelAll()
      stopIdle()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Click or any key during the intro skips to the end.
  useEffect(() => {
    if (stage === 'done') return
    const onSkip = () => skip()
    const onKey = (e: KeyboardEvent) => {
      // the key only skips; don't let Space/arrows also scroll the page
      if (e.key !== 'Tab') e.preventDefault()
      skip()
    }
    window.addEventListener('pointerdown', onSkip)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', onSkip)
      window.removeEventListener('keydown', onKey)
    }
  }, [stage, skip])

  // Pause idle motion while the tab is hidden.
  useEffect(() => {
    const onVis = () => idle.current.forEach((c) => (document.hidden ? c.pause() : c.play()))
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  // Resize: recompute geometry; snap to the end state if we're resting there.
  useEffect(() => {
    let raf = 0
    const onResize = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const next = readDims()
        dimsRef.current = next
        setDims(next)
        if (stageRef.current === 'done') {
          mv.b.set(next.Gs)
          mv.acornY.set(next.restY)
          startIdle()
        }
      })
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startIdle])

  const value: IntroContextValue = {
    stage,
    dims,
    dimsRef,
    mv,
    contentVisible,
    instant,
    logoInNav,
    reducedMotion,
    labelTextRef,
    navLogoRef,
    replay,
  }

  return <IntroContext.Provider value={value}>{children}</IntroContext.Provider>
}
