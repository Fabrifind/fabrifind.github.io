import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { defaultPriorities, type Priorities } from '../ranking'
import { config } from '../config'
import { useMode } from '../mode/ModeContext'
import { useTag, type Care } from '../welcome/tag'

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

/**
 * The welcome tag's "What matters most to you?" answers lean on the sliders:
 * sustainability and price raise theirs, feel and drape asks for a fluid drape.
 * Made in India and quick delivery have no slider yet, so they change nothing here.
 */
export function withCares(p: Priorities, cares: Care[]): Priorities {
  const out = { ...p }
  if (cares.includes('sustainability')) out.sustainability = 90
  if (cares.includes('price')) out.affordability = 90
  if (cares.includes('drape')) out.drape = config.drapeMode === 'twoEnded' ? -50 : 80
  return out
}

export const samePriorities = (a: Priorities, b: Priorities) =>
  (Object.keys(a) as (keyof Priorities)[]).every((k) => Math.round(a[k]) === Math.round(b[k]))

/**
 * "What matters to me", shared by the landing popover and the Results panel;
 * kept for this tab. Untouched sliders follow the mode's defaults.
 */
export function PrioritiesProvider({ children }: { children: ReactNode }) {
  const { mode } = useMode()
  const { cares } = useTag()
  const caresKey = cares.join(',')
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const defaults = useMemo(() => withCares(defaultPriorities(mode), cares), [mode, caresKey])
  const [state, setState] = useState<Stored>(() => read(defaults))

  // new tag answers set the sliders; a mode switch moves only untouched ones
  const last = useRef({ mode, caresKey })
  useEffect(() => {
    const caresChanged = last.current.caresKey !== caresKey
    if (!caresChanged && last.current.mode === mode) return
    last.current = { mode, caresKey }
    setState((s) => (s.touched && !caresChanged ? s : { priorities: defaults, touched: false }))
  }, [mode, caresKey, defaults])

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
