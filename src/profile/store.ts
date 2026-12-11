import { useSyncExternalStore } from 'react'
import { PROJECTS_KEY, readChapters, writeChapters } from '../projects/store'
import { demoChapters, demoCommunity, demoSamples } from '../data/demoUser'

/*
 * The Profile page's own settings, kept in this browser:
 *   fabrifind-notifications  which updates you'd like (settings only: nothing is ever sent)
 *   fabrifind-recent         the last materials you opened, newest first
 * plus the example activity for the demo account and "Clear demo data".
 */

/* ─────────────────────────── a tiny store ─────────────────────────── */

function store<T>(key: string, fallback: T, ok: (v: unknown) => v is T) {
  const listeners = new Set<() => void>()
  const read = (): T => {
    try {
      const v: unknown = JSON.parse(window.localStorage.getItem(key) || 'null')
      return ok(v) ? v : fallback
    } catch {
      return fallback
    }
  }
  let current = typeof window === 'undefined' ? fallback : read()
  const get = () => current
  const set = (v: T) => {
    current = v
    try {
      window.localStorage.setItem(key, JSON.stringify(v))
    } catch {
      /* storage off: kept for this visit */
    }
    listeners.forEach((l) => l())
  }
  const subscribe = (l: () => void) => {
    listeners.add(l)
    return () => listeners.delete(l)
  }
  const use = () => useSyncExternalStore(subscribe, get, get)
  return { get, set, use }
}

/* ─────────────────────────── notifications ─────────────────────────── */

export type NotifyKey = 'wishlist' | 'replies' | 'mentors' | 'samples'

export const NOTIFY_OPTIONS: { key: NotifyKey; label: string }[] = [
  { key: 'wishlist', label: 'Price drops and back-in-stock alerts on my wishlist' },
  { key: 'replies', label: 'Replies to my community posts' },
  { key: 'mentors', label: 'Answers from mentors' },
  { key: 'samples', label: 'Sample request updates' },
]

export type Notify = Record<NotifyKey, boolean>
const NOTIFY_DEFAULT: Notify = { wishlist: true, replies: true, mentors: true, samples: true }
const isNotify = (v: unknown): v is Notify =>
  !!v && typeof v === 'object' && NOTIFY_OPTIONS.every((o) => typeof (v as Notify)[o.key] === 'boolean')

const notify = store<Notify>('fabrifind-notifications', NOTIFY_DEFAULT, isNotify)
export const useNotify = notify.use
export const setNotify = (k: NotifyKey, on: boolean) => notify.set({ ...notify.get(), [k]: on })

/* ─────────────────────────── recently viewed ─────────────────────────── */

const RECENT_MAX = 6
const isIds = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string')
const recent = store<string[]>('fabrifind-recent', [], isIds)
export const useRecent = recent.use

/** Called by each material page as it opens. */
export function trackViewed(id: string) {
  const list = recent.get()
  if (list[0] === id) return
  recent.set([id, ...list.filter((x) => x !== id)].slice(0, RECENT_MAX))
}

/* ─────────────────────────── demo data ─────────────────────────── */

const SEEDED_KEY = 'fabrifind-demo-seeded'
/** this tab only: after "Clear demo data" nothing is added back until the next visit */
const CLEARED_KEY = 'fabrifind-demo-cleared'

/** true while the examples should stay away (cleared in this tab) */
export function demoHeldBack() {
  try {
    return window.sessionStorage.getItem(CLEARED_KEY) === '1'
  } catch {
    return false
  }
}

/** Once per browser: example projects, sample requests and community posts, only where there's nothing yet. */
export function seedDemo() {
  try {
    const ls = window.localStorage
    if (ls.getItem(SEEDED_KEY) || demoHeldBack()) return
    if (!readChapters().length) writeChapters(demoChapters())
    if (!JSON.parse(ls.getItem('mf-sent-requests') || '[]').length)
      ls.setItem('mf-sent-requests', JSON.stringify(demoSamples()))
    // an empty community record is written as soon as the page opens, so look for posts, not the key
    const community = JSON.parse(ls.getItem('fabrifind-community') || '{}')
    if (!community.posts?.length && !community.replies?.length)
      ls.setItem('fabrifind-community', JSON.stringify({ ...community, ...demoCommunity() }))
    ls.setItem(SEEDED_KEY, '1')
  } catch {
    /* storage off: start empty */
  }
}

/** Every key the demo account's data lives under (preferences and notifications stay). */
const DEMO_KEYS = [
  'mf-wishlist',
  'mf-wishlist-demo',
  'mf-sample-bag',
  'mf-sent-requests',
  PROJECTS_KEY,
  'mf-projects-last',
  'fabrifind-community',
  'fabrifind-recent',
  'fabrifind-me',
  SEEDED_KEY,
]

/** Removes the example wishlist, projects, samples, notes and profile edits, then reloads empty. */
export function clearDemoData() {
  try {
    const ls = window.localStorage
    DEMO_KEYS.forEach((k) => ls.removeItem(k))
    // studio notes, one key per material
    Object.keys(ls)
      .filter((k) => k.startsWith('mf-notes-'))
      .forEach((k) => ls.removeItem(k))
    window.sessionStorage.setItem(CLEARED_KEY, '1')
    window.sessionStorage.removeItem('mf-projects-opened')
    window.sessionStorage.setItem('fabrifind-toast', 'Demo data cleared')
  } catch {
    /* storage off: nothing was stored */
  }
  window.location.reload()
}

/** A one-off message left for after a reload ("Demo data cleared"). */
export function takeToast() {
  try {
    const t = window.sessionStorage.getItem('fabrifind-toast')
    window.sessionStorage.removeItem('fabrifind-toast')
    return t
  } catch {
    return null
  }
}
