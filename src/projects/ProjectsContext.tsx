import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { sameLook, type Look } from '../tryon/looks'
import {
  chapterTitle,
  currentChapter,
  lastSavedId,
  migrate,
  newChapter,
  now,
  readChapters,
  rememberOpened,
  rememberSaved,
  uid,
  writeChapters,
  type Chapter,
  type Cover,
  type Item,
  type Pos,
} from './store'
import { SaveCard } from './SaveCard'
import { PaperToast, type Toast } from './PaperToast'

/** What a "save to my projects" button hands the card. */
export type SaveRequest =
  | { kind: 'material'; materialId: string }
  | { kind: 'look'; look: Look }
  | { kind: 'sketch'; image: string; fabric: string | null }
  | { kind: 'new-chapter' }

export const STORAGE_FULL = 'Couldn’t save: your browser storage is full. Remove a sketch and try again.'
const TOAST_MS = 2800
const UNDO_MS = 6000

type ItemDraft =
  | { type: 'material'; materialId: string; usedFor?: string }
  | { type: 'look'; look: Look }
  | { type: 'sketch'; image: string; fabric: string | null }
  | { type: 'note'; text: string; kind: 'note' | 'faculty' | 'supplier' }

type Value = {
  chapters: Chapter[]
  /** the chapter showing on My Projects */
  active: Chapter | null
  openChapter: (id: string) => void
  createChapter: (name: string, cover: Cover) => Chapter | null
  updateChapter: (id: string, patch: Partial<Pick<Chapter, 'name' | 'brief' | 'feel' | 'cover' | 'caption' | 'moodWords'>>) => void
  deleteChapter: (id: string) => void
  /** the new item, or null if it couldn't be stored (a toast says so) */
  addItem: (chapterId: string, draft: ItemDraft) => Item | null
  updateItem: (chapterId: string, itemId: string, patch: Partial<Item>) => void
  removeItem: (chapterId: string, itemId: string, opts?: { quiet?: boolean }) => void
  setPositions: (chapterId: string, patch: Record<string, Pos>) => void
  clearPositions: (chapterId: string) => void
  hasMaterial: (materialId: string) => boolean
  openSave: (req: SaveRequest, returnFocus?: HTMLElement | null) => void
  toast: (t: Omit<Toast, 'id'>) => void
}

const ProjectsContext = createContext<Value | null>(null)

export const useProjects = () => {
  const ctx = useContext(ProjectsContext)
  if (!ctx) throw new Error('useProjects must be used inside ProjectsProvider')
  return ctx
}

/** The one way into the save card from anywhere on the site. */
export const useSaveToProjects = () => useProjects().openSave

function makeItem(d: ItemDraft): Item {
  const base = { id: uid(d.type), savedAt: now() }
  return { ...base, ...d } as Item
}

/** Chapters, their items and collage positions; the "Save to which chapter?" card and its paper toast. */
export function ProjectsProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate()
  const [chapters, setChapters] = useState<Chapter[]>(() => migrate(readChapters()))
  const ref = useRef(chapters)
  const [activeId, setActiveId] = useState<string | null>(() => currentChapter(ref.current)?.id ?? null)

  /** Writes and shows the next list. `strict`: when it can't be stored, keep what was there. */
  const commit = useCallback((next: Chapter[], strict = false) => {
    const ok = writeChapters(next)
    if (ok || !strict) {
      ref.current = next
      setChapters(next)
    }
    return ok
  }, [])
  const mapChapter = useCallback(
    (id: string, fn: (c: Chapter) => Chapter, strict = false) =>
      commit(ref.current.map((c) => (c.id === id ? fn(c) : c)), strict),
    [commit],
  )

  const [toastState, setToast] = useState<Toast | null>(null)
  const toastTimer = useRef<number>()
  const toast = useCallback((t: Omit<Toast, 'id'>) => {
    window.clearTimeout(toastTimer.current)
    setToast({ ...t, id: Date.now() })
    toastTimer.current = window.setTimeout(() => setToast(null), t.ms ?? TOAST_MS)
  }, [])
  const closeToast = useCallback(() => {
    window.clearTimeout(toastTimer.current)
    setToast(null)
  }, [])

  const openChapter = useCallback((id: string) => {
    rememberOpened(id)
    setActiveId(id)
  }, [])

  const createChapter = useCallback(
    (name: string, cover: Cover) => {
      const c = newChapter(ref.current, name, cover)
      if (!commit([...ref.current, c], true)) {
        toast({ text: STORAGE_FULL, ms: UNDO_MS })
        return null
      }
      return c
    },
    [commit, toast],
  )

  const updateChapter = useCallback<Value['updateChapter']>(
    (id, patch) => mapChapter(id, (c) => ({ ...c, ...patch })),
    [mapChapter],
  )

  const deleteChapter = useCallback(
    (id: string) => {
      const list = ref.current
      const at = list.findIndex((c) => c.id === id)
      if (at < 0) return
      const gone = list[at]
      const rest = list.filter((c) => c.id !== id)
      commit(rest)
      setActiveId((cur) => (cur === id ? (rest[Math.max(0, at - 1)]?.id ?? null) : cur))
      toast({
        text: `deleted ${chapterTitle(gone)}`,
        ms: UNDO_MS,
        action: {
          label: 'undo',
          onClick: () => {
            const back = [...ref.current]
            back.splice(Math.min(at, back.length), 0, gone)
            commit(back)
            setActiveId(gone.id)
            rememberOpened(gone.id)
          },
        },
      })
    },
    [commit, toast],
  )

  const addItem = useCallback(
    (chapterId: string, draft: ItemDraft) => {
      const item = makeItem(draft)
      const ok = mapChapter(chapterId, (c) => ({ ...c, items: [...c.items, item] }), true)
      if (!ok) {
        toast({ text: STORAGE_FULL, ms: UNDO_MS })
        return null
      }
      return item
    },
    [mapChapter, toast],
  )

  const updateItem = useCallback(
    (chapterId: string, itemId: string, patch: Partial<Item>) =>
      mapChapter(chapterId, (c) => ({
        ...c,
        items: c.items.map((i) => (i.id === itemId ? ({ ...i, ...patch } as Item) : i)),
      })),
    [mapChapter],
  )

  const removeItem = useCallback(
    (chapterId: string, itemId: string, opts?: { quiet?: boolean }) => {
      const ch = ref.current.find((c) => c.id === chapterId)
      const at = ch?.items.findIndex((i) => i.id === itemId) ?? -1
      if (!ch || at < 0) return
      const item = ch.items[at]
      const pos = ch.positions[itemId]
      mapChapter(chapterId, (c) => {
        const positions = { ...c.positions }
        delete positions[itemId]
        return { ...c, items: c.items.filter((i) => i.id !== itemId), positions }
      })
      if (opts?.quiet) return
      toast({
        text: 'removed from the page',
        ms: UNDO_MS,
        action: {
          label: 'undo',
          onClick: () =>
            mapChapter(chapterId, (c) => {
              const items = [...c.items]
              items.splice(Math.min(at, items.length), 0, item)
              return { ...c, items, positions: pos ? { ...c.positions, [itemId]: pos } : c.positions }
            }),
        },
      })
    },
    [mapChapter, toast],
  )

  const setPositions = useCallback(
    (chapterId: string, patch: Record<string, Pos>) =>
      mapChapter(chapterId, (c) => ({ ...c, positions: { ...c.positions, ...patch } })),
    [mapChapter],
  )
  const clearPositions = useCallback(
    (chapterId: string) => mapChapter(chapterId, (c) => ({ ...c, positions: {} })),
    [mapChapter],
  )

  /* ── the save card ── */
  const [request, setRequest] = useState<SaveRequest | null>(null)
  const returnTo = useRef<HTMLElement | null>(null)
  const openSave = useCallback((req: SaveRequest, from?: HTMLElement | null) => {
    returnTo.current = from ?? (document.activeElement as HTMLElement | null)
    setRequest(req)
  }, [])
  const closeSave = useCallback(() => {
    setRequest(null)
    const el = returnTo.current
    if (el && document.contains(el)) window.setTimeout(() => el.focus({ preventScroll: true }), 0)
  }, [])

  const openLink = useCallback(
    (id: string) => ({
      label: 'open →',
      onClick: () => {
        openChapter(id)
        navigate('/projects')
      },
    }),
    [navigate, openChapter],
  )

  /** Saves the card's choice; returns false to keep the card open (storage full). */
  const confirmSave = useCallback(
    (choice: { chapterId: string | null; newName: string; cover: Cover; usedFor: string }) => {
      const req = request
      if (!req) return false
      let ch = choice.chapterId ? ref.current.find((c) => c.id === choice.chapterId) ?? null : null
      if (!ch) {
        ch = createChapter(choice.newName, choice.cover)
        if (!ch) return false
      }
      rememberSaved(ch.id)
      if (req.kind === 'new-chapter') {
        openChapter(ch.id)
        toast({ text: `started ${chapterTitle(ch)}` })
        closeSave()
        return true
      }

      // the same material or look twice in one chapter is still one piece
      const dupe =
        (req.kind === 'material' && ch.items.find((i) => i.type === 'material' && i.materialId === req.materialId)) ||
        (req.kind === 'look' && ch.items.find((i) => i.type === 'look' && sameLook(i.look, req.look)))
      if (dupe) {
        const usedFor = choice.usedFor.trim()
        if (req.kind === 'material' && usedFor && dupe.type === 'material' && dupe.usedFor !== usedFor)
          updateItem(ch.id, dupe.id, { usedFor })
        toast({ text: `already in ${chapterTitle(ch)}`, action: openLink(ch.id) })
        closeSave()
        return true
      }

      const draft: ItemDraft =
        req.kind === 'material'
          ? { type: 'material', materialId: req.materialId, usedFor: choice.usedFor.trim() || undefined }
          : req.kind === 'look'
            ? { type: 'look', look: req.look }
            : { type: 'sketch', image: req.image, fabric: req.fabric }
      if (!addItem(ch.id, draft)) return false
      toast({ text: `saved to ${chapterTitle(ch)}`, action: openLink(ch.id), ms: 4200 })
      closeSave()
      return true
    },
    [request, createChapter, openChapter, toast, closeSave, updateItem, addItem, openLink],
  )

  const active = chapters.find((c) => c.id === activeId) ?? chapters[0] ?? null

  const value = useMemo<Value>(
    () => ({
      chapters,
      active,
      openChapter,
      createChapter,
      updateChapter,
      deleteChapter,
      addItem,
      updateItem,
      removeItem,
      setPositions,
      clearPositions,
      hasMaterial: (id) => chapters.some((c) => c.items.some((i) => i.type === 'material' && i.materialId === id)),
      openSave,
      toast,
    }),
    [chapters, active, openChapter, createChapter, updateChapter, deleteChapter, addItem, updateItem, removeItem, setPositions, clearPositions, openSave, toast],
  )

  return (
    <ProjectsContext.Provider value={value}>
      {children}
      {request && (
        <SaveCard
          request={request}
          chapters={chapters}
          defaultId={
            (chapters.find((c) => c.id === lastSavedId()) ?? active ?? null)?.id ?? null
          }
          onRename={(id, name) => updateChapter(id, { name })}
          onSave={confirmSave}
          onClose={closeSave}
        />
      )}
      <PaperToast toast={toastState} onClose={closeToast} />
    </ProjectsContext.Provider>
  )
}
