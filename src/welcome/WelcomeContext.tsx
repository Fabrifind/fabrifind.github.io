import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { useReducedMotion } from 'framer-motion'
import { useMode } from '../mode/ModeContext'
import { getTag, saveTag, useTag, type Tag } from './tag'
import { syncRoleToView } from '../community/me'

/**
 * The welcome swatch tag and the logo hand-off after it.
 *
 *   off      no tag; the header shows as usual
 *   tag      the tag hangs over the blurred landing; no header
 *   forming  "Start exploring" or "Skip": the lockup forms on the tag and the tag lifts away
 *   flying   the lockup travels to the header, the page un-blurs, the header fades in
 */
export type Phase = 'off' | 'tag' | 'forming' | 'flying'

/** ms from the click to the lockup leaving the tag, and to everything settled (about 1.2 s in all) */
export const FORM_MS = 600
export const FLY_MS = 650

type Value = {
  phase: Phase
  /** which step the tag opens on: 0 the front, 1 the first question */
  startStep: number
  /** reopen the tag ("change" on the landing): at question 1 */
  openTag: (step?: number) => void
  /** save (or skip) and run the hand-off */
  finish: (answers: Omit<Tag, 'done' | 'skipped'> | null) => void
  reducedMotion: boolean
}

const WelcomeContext = createContext<Value | null>(null)

export const useWelcome = () => {
  const ctx = useContext(WelcomeContext)
  if (!ctx) throw new Error('useWelcome must be used inside WelcomeProvider')
  return ctx
}

export function WelcomeProvider({ children }: { children: ReactNode }) {
  const reducedMotion = !!useReducedMotion()
  const { pathname } = useLocation()
  const { setMode } = useMode()
  const tag = useTag()
  // first visit: the tag hangs over the landing before anything else
  const [phase, setPhase] = useState<Phase>(() => (!getTag().done && pathname === '/' ? 'tag' : 'off'))
  const [startStep, setStartStep] = useState(0)
  const timers = useRef<number[]>([])

  // arriving on the landing later in the visit, still without a tag
  useEffect(() => {
    if (pathname === '/' && !tag.done && phase === 'off') {
      setStartStep(0)
      setPhase('tag')
    }
  }, [pathname, tag.done, phase])

  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  // the role picks the browsing mode for Results and material pages, and the profile role
  useEffect(() => {
    if (tag.role === 'student' || tag.role === 'brand') {
      setMode(tag.role, { quiet: true })
      // "Viewing as" and the profile role are one setting
      syncRoleToView(tag.role)
    }
  }, [tag.role, setMode])

  const openTag = useCallback((step = 1) => {
    timers.current.forEach(clearTimeout)
    setStartStep(step)
    setPhase('tag')
  }, [])

  const finish = useCallback(
    (answers: Omit<Tag, 'done' | 'skipped'> | null) => {
      const before = getTag()
      saveTag(
        answers
          ? { ...answers, done: true, skipped: false }
          : // skipping keeps any earlier answers (a "change" that was skipped)
            { ...before, done: true, skipped: !before.role },
      )
      if (reducedMotion) {
        setPhase('off')
        return
      }
      setPhase('forming')
      timers.current.push(
        window.setTimeout(() => setPhase('flying'), FORM_MS),
        window.setTimeout(() => setPhase('off'), FORM_MS + FLY_MS),
      )
    },
    [reducedMotion],
  )

  // the page behind can't scroll while the tag hangs over it
  const covering = phase === 'tag' || phase === 'forming'
  useEffect(() => {
    if (!covering) return
    const html = document.documentElement
    const prev = html.style.overflow
    html.style.overflow = 'hidden'
    return () => {
      html.style.overflow = prev
    }
  }, [covering])

  const value = useMemo(
    () => ({ phase, startStep, openTag, finish, reducedMotion }),
    [phase, startStep, openTag, finish, reducedMotion],
  )
  return <WelcomeContext.Provider value={value}>{children}</WelcomeContext.Provider>
}
