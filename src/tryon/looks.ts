// Pinned looks and dyes, kept in this browser (localStorage) for now.
// Saving a look or sketch to My Projects goes through projects/ProjectsContext (the save card).

import { useCallback, useEffect, useState } from 'react'
import type { ModelId } from './manifest'

/**
 * `garment` is one garment id or an outfit ("top-1+midi-skirt", see garments.ts).
 * `fabric` is the fabric last applied; `parts` (optional) is the fabric on each garment of the outfit.
 */
export type Look = {
  garment: string
  fabric: string | null
  dye: string | null
  model: ModelId
  parts?: Record<string, string | null>
}

export const PIN_MAX = 4
const PINS_KEY = 'mf-tryon-pins'

const partsKey = (l: Look) =>
  l.parts
    ? Object.keys(l.parts)
        .sort()
        .map((k) => `${k}:${l.parts![k] ?? ''}`)
        .join(',')
    : ''

export const sameLook = (a: Look, b: Look) =>
  a.garment === b.garment && a.fabric === b.fabric && a.dye === b.dye && a.model === b.model && partsKey(a) === partsKey(b)

const isLook = (v: unknown): v is Look =>
  !!v && typeof (v as Look).garment === 'string' && typeof (v as Look).model === 'string'

function read<T>(key: string, ok: (v: unknown) => v is T): T[] {
  try {
    const v = JSON.parse(window.localStorage.getItem(key) || '[]')
    return Array.isArray(v) ? v.filter(ok) : []
  } catch {
    return []
  }
}

function write(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    // storage off or full: kept for this visit only
    return false
  }
}

/** Up to four pinned looks, newest last. */
export function usePins() {
  const [pins, setPins] = useState<Look[]>(() => read(PINS_KEY, isLook).slice(-PIN_MAX))
  useEffect(() => {
    write(PINS_KEY, pins)
  }, [pins])
  const pin = useCallback(
    (l: Look) =>
      setPins((cur) => (cur.some((x) => sameLook(x, l)) ? cur : [...cur, l].slice(-PIN_MAX))),
    [],
  )
  const unpin = useCallback((l: Look) => setPins((cur) => cur.filter((x) => !sameLook(x, l))), [])
  return { pins, pin, unpin }
}

/**
 * Natural dyes to see the cloth in colour. `null` is the cloth as it comes.
 * Multiplied over the weave, so the texture stays.
 */
export const DYES: { id: string | null; name: string; color: string | null }[] = [
  { id: null, name: 'undyed', color: null },
  { id: 'indigo', name: 'indigo', color: '#5B7196' },
  { id: 'madder', name: 'madder', color: '#C97B70' },
  { id: 'turmeric', name: 'turmeric', color: '#E6C066' },
  { id: 'myrobalan', name: 'myrobalan', color: '#B4BD8C' },
  { id: 'rose', name: 'rose', color: '#E3AEB6' },
  { id: 'iron', name: 'iron black', color: '#77706C' },
]

export const dyeColor = (id: string | null) => DYES.find((d) => d.id === id)?.color ?? null
export const dyeName = (id: string | null) => DYES.find((d) => d.id === id)?.name ?? 'undyed'
