import { useSyncExternalStore } from 'react'

/*
 * "Your Fabrifind tag": the four welcome questions and where the answers live.
 *
 * Saved in this browser (localStorage) for now. There are no accounts yet; when
 * the Profile is built, read and write the answers through getTag() / saveTag()
 * here, so the swatch tag, the landing and Results keep working unchanged.
 */

export type Role = 'student' | 'brand' | 'exploring'
export type Care = 'sustainability' | 'price' | 'drape' | 'india' | 'delivery'
export type Qty = 'samples' | 'small' | 'medium' | 'bulk'

export type Tag = {
  role: Role | null
  working: string | null
  cares: Care[]
  qty: Qty | null
  /** finished or skipped: the tag doesn't open by itself again */
  done: boolean
  /** skipped without answering */
  skipped: boolean
}

export type Option<V extends string = string> = { value: V; title: string; note: string }

export const ROLE_OPTIONS: Option<Role>[] = [
  { value: 'student', title: 'Design student', note: 'I want to understand materials in depth' },
  { value: 'brand', title: 'Brand or designer', note: 'I source fabric for collections and production' },
  { value: 'exploring', title: 'Just exploring', note: 'Show me around first' },
]

export const WORKING_OPTIONS: Record<Role, Option[]> = {
  student: [
    { value: 'jury', title: 'College project or jury', note: 'A brief with a deadline and a small budget' },
    { value: 'portfolio', title: 'Portfolio piece', note: 'One garment that shows what I can do' },
    { value: 'learning', title: 'Learning about materials', note: 'How fabrics are made and how they behave' },
  ],
  brand: [
    { value: 'collection', title: 'A new collection', note: 'Choosing fabrics for the next range' },
    { value: 'sampling', title: 'Sampling', note: 'Trying a few fabrics before committing' },
    { value: 'production', title: 'A production run', note: 'Ordering fabric for a confirmed style' },
  ],
  exploring: [
    { value: 'looking', title: 'Just looking around', note: 'Seeing what Fabrifind can do' },
    { value: 'personal', title: 'A personal project', note: 'Something I want to make for myself' },
  ],
}

export const CARE_OPTIONS: Option<Care>[] = [
  { value: 'sustainability', title: 'Sustainability and certifications', note: 'How it is grown and made, and the proof' },
  { value: 'price', title: 'Price', note: 'What it costs per metre' },
  { value: 'drape', title: 'Feel and drape', note: 'How it falls and how it feels on the skin' },
  { value: 'india', title: 'Made in India', note: 'Grown, spun or woven here' },
  { value: 'delivery', title: 'Quick delivery', note: 'Short lead times' },
]
export const MAX_CARES = 3

export const QTY_OPTIONS: Option<Qty>[] = [
  { value: 'samples', title: 'A few samples', note: 'Under 2 m' },
  { value: 'small', title: 'Small batch', note: '2 to 20 m' },
  { value: 'medium', title: 'Medium batch', note: '20 to 100 m' },
  { value: 'bulk', title: 'Bulk', note: '100 m and more' },
]

const titleOf = <V extends string>(list: Option<V>[], v: string | null) => list.find((o) => o.value === v)?.title

/** The care-label rows on the summary step. */
export function tagRows(t: Tag) {
  const working = t.role ? titleOf(WORKING_OPTIONS[t.role], t.working) : undefined
  return [
    { label: 'Role', value: titleOf(ROLE_OPTIONS, t.role) ?? 'Not set' },
    { label: 'Working on', value: working ?? 'Not set' },
    {
      label: 'Cares about',
      value: t.cares.length ? t.cares.map((c) => titleOf(CARE_OPTIONS, c)).join(', ') : 'Not set',
    },
    { label: 'Usually needs', value: titleOf(QTY_OPTIONS, t.qty) ?? 'Not set' },
  ]
}

/* ─────────────────────────── storage ─────────────────────────── */

const KEY = 'fabrifind-tag'
export const EMPTY_TAG: Tag = { role: null, working: null, cares: [], qty: null, done: false, skipped: false }

const isRole = (v: unknown): v is Role => v === 'student' || v === 'brand' || v === 'exploring'
const isQty = (v: unknown): v is Qty => QTY_OPTIONS.some((o) => o.value === v)
const isCare = (v: unknown): v is Care => CARE_OPTIONS.some((o) => o.value === v)

function read(): Tag {
  try {
    const v = JSON.parse(window.localStorage.getItem(KEY) || 'null')
    if (!v || typeof v !== 'object') return EMPTY_TAG
    return {
      role: isRole(v.role) ? v.role : null,
      working: typeof v.working === 'string' ? v.working : null,
      cares: Array.isArray(v.cares) ? v.cares.filter(isCare).slice(0, MAX_CARES) : [],
      qty: isQty(v.qty) ? v.qty : null,
      done: v.done === true,
      skipped: v.skipped === true,
    }
  } catch {
    return EMPTY_TAG
  }
}

let current: Tag = typeof window === 'undefined' ? EMPTY_TAG : read()
const listeners = new Set<() => void>()

export const getTag = () => current

export function saveTag(t: Tag) {
  current = t
  try {
    window.localStorage.setItem(KEY, JSON.stringify(t))
  } catch {
    /* storage off: remembered for this visit */
  }
  listeners.forEach((l) => l())
}

// another tab, or localStorage cleared by hand and the page focused again
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY && e.key !== null) return
    current = read()
    listeners.forEach((l) => l())
  })
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export const useTag = () => useSyncExternalStore(subscribe, getTag, getTag)

/** "a design student" · "a brand or designer" · "a guest" */
export const viewingAs = (role: Role | null) =>
  role === 'student' ? 'a design student' : role === 'brand' ? 'a brand or designer' : 'a guest'
