import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { defaultPriorities, type Priorities } from '../ranking'
import { useMode } from '../mode/ModeContext'

const KEY = 'mf-priorities'

type Value = {
  priorities: Priorities
  /** the person's own values: from here on, switching modes leaves them alone */
  setPriorities: (p: Priorities) => void
  /** back to the current mode's defaults */
  reset: () => void
  /** the current mode's defaults */
  defaults: Priorities
  /** the sliders were moved by hand and differ from this mode's defaults */
  custom: boolean
}

const PrioritiesContext = createContext<Value | null>(null)

export const usePriorities = () => {
  const ctx = useContext(PrioritiesContext)
  if (!ctx) throw new Error('usePriorities must be used inside PrioritiesProvider')
  return ctx
}

type Stored = { priorities: Priorities; touched: boolean }

const read = (fallback: Priorities): Stored => {
  try {
    const v = JSON.parse(window.sessionStorage.getItem(KEY) || 'null')
    if (v?.priorities) return { priorities: { ...fallback, ...v.priorities }, touched: !!v.touched }
  } catch {
    /* storage off or old format */
  }
  return { priorities: fallback, touched: false }
}

export const samePriorities = (a: Priorities, b: Priorities) =>
  (Object.keys(a) as (keyof Priorities)[]).every((k) => Math.round(a[k]) === Math.round(b[k]))

/**
 * "What matters to me", shared by the landing popover and the Results panel;
 * kept for this tab. Untouched sliders follow the mode's defaults.
 */
export function PrioritiesProvider({ children }: { children: ReactNode }) {
  const { mode } = useMode()
  const defaults = useMemo(() => defaultPriorities(mode), [mode])
  const [state, setState] = useState<Stored>(() => read(defaults))

  // a mode switch moves untouched sliders to the new defaults
  const lastMode = useRef(mode)
  useEffect(() => {
    if (lastMode.current === mode) return
    lastMode.current = mode
    setState((s) => (s.touched ? s : { priorities: defaults, touched: false }))
  }, [mode, defaults])

  useEffect(() => {
    try {
      window.sessionStorage.setItem(KEY, JSON.stringify(state))
    } catch {
      /* storage unavailable */
    }
  }, [state])

  const setPriorities = useCallback(
    (p: Priorities) =>
      setState((s) =>
        samePriorities(p, s.priorities) ? s : { priorities: p, touched: s.touched || !samePriorities(p, defaults) },
      ),
    [defaults],
  )
  const reset = useCallback(() => setState({ priorities: defaults, touched: false }), [defaults])

  const value = useMemo(
    () => ({
      priorities: state.priorities,
      setPriorities,
      reset,
      defaults,
      custom: state.touched && !samePriorities(state.priorities, defaults),
    }),
    [state, setPriorities, reset, defaults],
  )
  return <PrioritiesContext.Provider value={value}>{children}</PrioritiesContext.Provider>
}
