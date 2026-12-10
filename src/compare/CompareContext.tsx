import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

export const COMPARE_MAX = 3
const KEY = 'mf-compare'

type CompareValue = {
  ids: string[]
  has: (id: string) => boolean
  full: boolean
  toggle: (id: string) => void
  add: (id: string) => void
  remove: (id: string) => void
  clear: () => void
}

const CompareContext = createContext<CompareValue | null>(null)

export const useCompare = () => {
  const ctx = useContext(CompareContext)
  if (!ctx) throw new Error('useCompare must be used inside CompareProvider')
  return ctx
}

const read = (): string[] => {
  try {
    const v = JSON.parse(window.sessionStorage.getItem(KEY) || '[]')
    return Array.isArray(v) ? v.slice(0, COMPARE_MAX) : []
  } catch {
    return []
  }
}

/** Up to three materials chosen for comparing, kept for this browser tab. */
export function CompareProvider({ children }: { children: ReactNode }) {
  const [ids, setIds] = useState<string[]>(read)

  useEffect(() => {
    try {
      window.sessionStorage.setItem(KEY, JSON.stringify(ids))
    } catch {
      /* storage unavailable: the tray just forgets on reload */
    }
  }, [ids])

  const add = useCallback(
    (id: string) => setIds((cur) => (cur.includes(id) || cur.length >= COMPARE_MAX ? cur : [...cur, id])),
    [],
  )
  const remove = useCallback((id: string) => setIds((cur) => cur.filter((x) => x !== id)), [])
  const toggle = useCallback(
    (id: string) =>
      setIds((cur) =>
        cur.includes(id) ? cur.filter((x) => x !== id) : cur.length >= COMPARE_MAX ? cur : [...cur, id],
      ),
    [],
  )
  const clear = useCallback(() => setIds([]), [])

  const value = useMemo(
    () => ({
      ids,
      has: (id: string) => ids.includes(id),
      full: ids.length >= COMPARE_MAX,
      toggle,
      add,
      remove,
      clear,
    }),
    [ids, toggle, add, remove, clear],
  )
  return <CompareContext.Provider value={value}>{children}</CompareContext.Provider>
}
