import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { DEFAULT_MODE, MODES, isMode, type Mode } from '../config/modes'

const KEY = 'mf-mode'
const NOTE_KEY = 'mf-mode-note-seen'
const TOAST_MS = 2500

type Toast = { id: number; text: string }

type Value = {
  mode: Mode
  /** switch modes; `quiet` skips the toast (e.g. following a shared link) */
  setMode: (m: Mode, opts?: { quiet?: boolean }) => void
  /** the first-visit "browsing as a student" note is still showing */
  showNote: boolean
  dismissNote: () => void
  toast: Toast | null
}

const ModeContext = createContext<Value | null>(null)

export const useMode = () => {
  const ctx = useContext(ModeContext)
  if (!ctx) throw new Error('useMode must be used inside ModeProvider')
  return ctx
}

const readMode = (): Mode => {
  try {
    const v = window.localStorage.getItem(KEY)
    return isMode(v) ? v : DEFAULT_MODE
  } catch {
    return DEFAULT_MODE
  }
}

const readNoteSeen = () => {
  try {
    return window.localStorage.getItem(NOTE_KEY) === '1'
  } catch {
    return false
  }
}

/** Design Student or Brand & Designer, remembered in this browser. */
export function ModeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<Mode>(readMode)
  const [noteSeen, setNoteSeen] = useState(readNoteSeen)
  const [toast, setToast] = useState<Toast | null>(null)
  const timer = useRef<number>()

  useEffect(() => {
    try {
      window.localStorage.setItem(KEY, mode)
    } catch {
      /* storage off: the mode lasts for this visit */
    }
  }, [mode])

  const dismissNote = useCallback(() => {
    setNoteSeen(true)
    try {
      window.localStorage.setItem(NOTE_KEY, '1')
    } catch {
      /* storage off */
    }
  }, [])

  const current = useRef(mode)
  current.current = mode

  const setMode = useCallback(
    (m: Mode, opts?: { quiet?: boolean }) => {
      if (current.current === m) return
      current.current = m
      setModeState(m)
      if (opts?.quiet) return
      dismissNote()
      clearTimeout(timer.current)
      setToast({ id: Date.now(), text: MODES[m].toast })
      timer.current = window.setTimeout(() => setToast(null), TOAST_MS)
    },
    [dismissNote],
  )

  useEffect(() => () => clearTimeout(timer.current), [])

  const value = useMemo(
    () => ({ mode, setMode, showNote: !noteSeen && mode === DEFAULT_MODE, dismissNote, toast }),
    [mode, setMode, noteSeen, dismissNote, toast],
  )
  return <ModeContext.Provider value={value}>{children}</ModeContext.Provider>
}
