// My Projects: chapters (whole collections) and what's saved in them, kept in this
// browser under "mf-projects". Plain functions here so non-React code (Compare's pick)
// can read the current chapter too; ProjectsContext wraps them for the pages.

import type { Look } from '../tryon/looks'

export const PROJECTS_KEY = 'mf-projects'
/** the chapter last saved to: the save card's default */
const LAST_SAVED_KEY = 'mf-projects-last'
/** the chapter last opened on My Projects, this session only */
const OPENED_KEY = 'mf-projects-opened'
const OLD_LOOKS_KEY = 'mf-project-looks'
const OLD_SKETCHES_KEY = 'mf-project-sketches'

export type Cover = 'sage' | 'rose' | 'cream' | 'plum'
export const COVERS: { id: Cover; name: string }[] = [
  { id: 'sage', name: 'sage' },
  { id: 'rose', name: 'rose' },
  { id: 'cream', name: 'cream' },
  { id: 'plum', name: 'plum' },
]

export type NoteKind = 'note' | 'faculty' | 'supplier'

type Base = { id: string; savedAt: string }
export type MaterialItem = Base & { type: 'material'; materialId: string; usedFor?: string }
export type LookItem = Base & { type: 'look'; look: Look }
export type SketchItem = Base & { type: 'sketch'; image: string; fabric: string | null }
export type NoteItem = Base & { type: 'note'; text: string; kind: NoteKind }
export type Item = MaterialItem | LookItem | SketchItem | NoteItem

/**
 * Where a piece sits on the collage: x in % of the canvas width, y in % of the
 * canvas's base height (the page grows past 100% when it needs to). z is stacking order.
 */
export type Pos = { x: number; y: number; z?: number }

export type Chapter = {
  id: string
  number: number
  name: string
  brief: string
  /** the answer to "What should it feel like?" */
  feel: string
  cover: Cover
  createdAt: string
  items: Item[]
  /** by item id, plus the decorations ("decor-seal", "decor-pearl-0"…) */
  positions: Record<string, Pos>
  /** set when the person edits the mood words; otherwise they come from the materials */
  moodWords?: { left: string[]; right: string[] }
  /** the one line at the bottom of the page */
  caption?: string
}

export const uid = (p: string) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
export const now = () => new Date().toISOString()

const isChapter = (v: unknown): v is Chapter =>
  !!v && typeof (v as Chapter).id === 'string' && Array.isArray((v as Chapter).items)

export function readChapters(): Chapter[] {
  try {
    const v = JSON.parse(window.localStorage.getItem(PROJECTS_KEY) || '[]')
    return Array.isArray(v)
      ? v.filter(isChapter).map((c) => ({ ...c, positions: c.positions ?? {}, items: c.items.filter((i) => i && i.id) }))
      : []
  } catch {
    return []
  }
}

/** false when the browser wouldn't store it (off, or full) */
export function writeChapters(list: Chapter[]) {
  try {
    window.localStorage.setItem(PROJECTS_KEY, JSON.stringify(list))
    return true
  } catch {
    return false
  }
}

const get = (store: () => Storage, key: string) => {
  try {
    return store().getItem(key)
  } catch {
    return null
  }
}
const set = (store: () => Storage, key: string, v: string) => {
  try {
    store().setItem(key, v)
  } catch {
    /* storage off */
  }
}
const local = () => window.localStorage
const session = () => window.sessionStorage

export const lastSavedId = () => get(local, LAST_SAVED_KEY)
export const rememberSaved = (id: string) => set(local, LAST_SAVED_KEY, id)
export const openedId = () => get(session, OPENED_KEY)
export const rememberOpened = (id: string) => set(session, OPENED_KEY, id)

/** The last opened on My Projects this session, else the last saved to. */
export function currentChapter(list = readChapters()): Chapter | null {
  return list.find((c) => c.id === openedId()) ?? list.find((c) => c.id === lastSavedId()) ?? null
}

export function newChapter(list: Chapter[], name: string, cover: Cover): Chapter {
  return {
    id: uid('ch'),
    number: list.reduce((n, c) => Math.max(n, c.number), 0) + 1,
    name: name.trim() || 'Untitled collection',
    brief: '',
    feel: '',
    cover,
    createdAt: now(),
    items: [],
    positions: {},
  }
}

export const chapterTitle = (c: Pick<Chapter, 'number' | 'name'>) => `Chapter ${c.number} · ${c.name}`

/**
 * Once: anything saved before chapters existed (mf-project-looks / mf-project-sketches)
 * moves into "Chapter 1 · My first collection", then the old keys go.
 */
export function migrate(list: Chapter[]): Chapter[] {
  const old = (key: string): unknown[] => {
    try {
      const v = JSON.parse(window.localStorage.getItem(key) || '[]')
      return Array.isArray(v) ? v : []
    } catch {
      return []
    }
  }
  const looks = old(OLD_LOOKS_KEY).filter(
    (v): v is Look & { savedAt?: string } =>
      !!v && typeof (v as Look).garment === 'string' && typeof (v as Look).model === 'string',
  )
  const sketches = old(OLD_SKETCHES_KEY).filter(
    (v): v is { image: string; fabric?: string | null; savedAt?: string } =>
      !!v && typeof (v as { image: string }).image === 'string',
  )
  if (!looks.length && !sketches.length) return list

  const NAME = 'My first collection'
  let target = list.find((c) => c.name === NAME)
  const out = target ? [...list] : [...list, (target = newChapter(list, NAME, 'sage'))]
  const items: Item[] = [
    ...looks.map(
      (l): LookItem => ({
        type: 'look',
        id: uid('look'),
        savedAt: l.savedAt ?? now(),
        look: { garment: l.garment, fabric: l.fabric ?? null, dye: l.dye ?? null, model: l.model },
      }),
    ),
    ...sketches.map(
      (s): SketchItem => ({ type: 'sketch', id: uid('sketch'), savedAt: s.savedAt ?? now(), image: s.image, fabric: s.fabric ?? null }),
    ),
  ]
  const moved = out.map((c) => (c.id === target!.id ? { ...c, items: [...c.items, ...items] } : c))
  if (writeChapters(moved)) {
    try {
      window.localStorage.removeItem(OLD_LOOKS_KEY)
      window.localStorage.removeItem(OLD_SKETCHES_KEY)
    } catch {
      /* ignore */
    }
  }
  return moved
}

/**
 * What the current chapter is for, as raw garment words for Compare's pick:
 * the "used for" of each material and the garment id of each saved look.
 */
export function currentGarmentWords(): { usedFor: string[]; lookGarments: string[] } {
  const c = currentChapter()
  if (!c) return { usedFor: [], lookGarments: [] }
  return {
    usedFor: c.items.flatMap((i) => (i.type === 'material' && i.usedFor?.trim() ? [i.usedFor.trim()] : [])),
    lookGarments: c.items.flatMap((i) => (i.type === 'look' ? [i.look.garment] : [])),
  }
}
