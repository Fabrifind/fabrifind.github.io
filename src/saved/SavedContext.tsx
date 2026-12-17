import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { byId, type Seller } from '../data/materials'
import { defaultQty } from '../material/profile'
import { DEMO_WISHLIST, currentPrice } from '../data/demoWishlist'
import { demoHeldBack } from '../profile/store'
import { demoRequestDate, isDemoRequest } from '../data/demoUser'

const WISHLIST_KEY = 'mf-wishlist'
/** 'seeded' once the example wishlist was added, 'cleared' after "Clear example data" */
const DEMO_KEY = 'mf-wishlist-demo'
const BAG_KEY = 'mf-sample-bag'
const SENT_KEY = 'mf-sent-requests'

/**
 * One sample request: a material from a particular seller listing.
 * A seller can have two listings of the same material (two Herbal Fab cottons),
 * so `product` is part of what identifies an item.
 * `qty` is metres; bags saved before it existed fall back to the seller's default.
 */
export type BagItem = { materialId: string; seller: string; product: string; qty?: number }

/**
 * A sample bag that was "sealed & sent" (demo: nothing leaves the browser).
 * My Projects reads these as the sample tracker.
 *
 *   id         unique per send, e.g. "req-1731900000000"
 *   sentAt     ISO date-time of the send
 *   status     'requested' for now; later 'replied' | 'posted' | 'arrived'
 *   items      the bag items as sent, each with its qty filled in
 *   deliverTo  free text, "name · city"
 *   note       the note to sellers
 *   bulk       Brand & Designer only: metres needed later and target ₹ / m (either may be null)
 */
export type SentRequest = {
  id: string
  sentAt: string
  status: 'requested' | 'replied' | 'posted' | 'arrived'
  items: (BagItem & { qty: number })[]
  deliverTo: string
  note: string
  bulk?: { qtyLater: number | null; targetPrice: number | null }
}

/**
 * One wishlist save (a material liked but not chosen yet; My projects holds the chosen ones).
 *
 *   materialId      the material
 *   savedAt         ISO date-time it was saved
 *   priceWhenSaved  lowest ₹ / m on the day it was saved (null: no price published).
 *                   When today's price is lower, the card shows "Price dropped".
 *   note            "Why I saved this…", edited in place on /wishlist
 *   backInStock     set when a seller has it again; the card shows "Back in stock"
 *   alertSeen       "Got it" was clicked: the price-drop / back-in-stock tag is hidden
 */
export type WishEntry = {
  materialId: string
  savedAt: string
  priceWhenSaved: number | null
  note: string
  backInStock?: boolean
  alertSeen?: boolean
}

export type WishAlert = { kind: 'price'; less: number; was: number } | { kind: 'stock' }

/** The update showing on a saved material, if any. */
export function alertOf(e: WishEntry): WishAlert | null {
  if (e.alertSeen) return null
  const now = currentPrice(e.materialId)
  if (e.priceWhenSaved != null && now != null && e.priceWhenSaved > now)
    return { kind: 'price', less: e.priceWhenSaved - now, was: e.priceWhenSaved }
  if (e.backInStock) return { kind: 'stock' }
  return null
}

export type SendDetails = Pick<SentRequest, 'deliverTo' | 'note' | 'bulk'>

type Value = {
  /** ids of the saved materials, oldest save first */
  wishlist: string[]
  wishes: WishEntry[]
  inWishlist: (id: string) => boolean
  toggleWishlist: (id: string) => void
  addWish: (id: string) => void
  /** removes it and hands back the entry and its place, for "Undo" */
  removeWish: (id: string) => { entry: WishEntry; at: number } | null
  restoreWish: (entry: WishEntry, at: number) => void
  updateWish: (id: string, patch: Partial<Pick<WishEntry, 'note' | 'alertSeen'>>) => void
  /** empties the wishlist, example saves included, and doesn't add the examples again */
  clearWishlist: () => void
  bag: BagItem[]
  /** without `product`, true if any listing from that seller is in the bag */
  inBag: (materialId: string, seller: string, product?: string) => boolean
  addToBag: (item: BagItem) => void
  /** removes it and hands back the item and its place, for "Undo" */
  removeFromBag: (materialId: string, seller: string, product?: string) => { item: BagItem; at: number } | null
  restoreToBag: (item: BagItem, at: number) => void
  updateQty: (materialId: string, seller: string, qty: number, product?: string) => void
  /** the item's metres, or the seller's default when it has none */
  qtyOf: (item: BagItem) => number
  sent: SentRequest[]
  /** moves the whole bag into `sent` and empties the bag; returns the new request */
  sendBag: (details: SendDetails) => SentRequest | null
}

const SavedContext = createContext<Value | null>(null)

export const useSaved = () => {
  const ctx = useContext(SavedContext)
  if (!ctx) throw new Error('useSaved must be used inside SavedProvider')
  return ctx
}

function read<T>(key: string, ok: (v: unknown) => v is T[]): T[] {
  try {
    const v = JSON.parse(window.localStorage.getItem(key) || '[]')
    return ok(v) ? v : []
  } catch {
    return []
  }
}

function useStored<T>(key: string, ok: (v: unknown) => v is T[]) {
  const [list, setList] = useState<T[]>(() => read(key, ok))
  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(list))
    } catch {
      /* storage off: kept for this visit only */
    }
  }, [key, list])
  return [list, setList] as const
}

const newWish = (materialId: string, savedAt = new Date().toISOString()): WishEntry => ({
  materialId,
  savedAt,
  priceWhenSaved: currentPrice(materialId),
  note: '',
})

const isWish = (x: unknown): x is WishEntry =>
  !!x && typeof (x as WishEntry).materialId === 'string' && typeof (x as WishEntry).savedAt === 'string'

/**
 * The stored wishlist. Lists saved before entries existed were plain ids: they become
 * entries saved "now". On the first visit an empty list gets the example saves.
 */
let firstRead: WishEntry[] | null = null
function readWishes(): WishEntry[] {
  // read once per page load (React's strict mode calls this twice; the examples are added once)
  if (firstRead) return firstRead
  let list: WishEntry[] = []
  try {
    const v: unknown = JSON.parse(window.localStorage.getItem(WISHLIST_KEY) || '[]')
    if (Array.isArray(v))
      list = v.flatMap((x) => (typeof x === 'string' ? [newWish(x)] : isWish(x) ? [{ ...x, note: x.note ?? '' }] : []))
    if (!list.length && !window.localStorage.getItem(DEMO_KEY) && !demoHeldBack()) {
      const day = 86_400_000
      list = DEMO_WISHLIST.filter((d) => byId(d.materialId)).map((d) => ({
        ...newWish(d.materialId, new Date(Date.now() - d.daysAgo * day).toISOString()),
        ...(d.priceWhenSaved != null && { priceWhenSaved: d.priceWhenSaved }),
        ...(d.backInStock && { backInStock: true }),
        note: d.note ?? '',
      }))
      window.localStorage.setItem(DEMO_KEY, 'seeded')
    }
  } catch {
    /* storage off: start empty */
  }
  firstRead = list.filter((e) => byId(e.materialId))
  return firstRead
}

const isBag = (v: unknown): v is BagItem[] =>
  Array.isArray(v) && v.every((x) => x && typeof x.materialId === 'string' && typeof x.seller === 'string')
const isSent = (v: unknown): v is SentRequest[] =>
  Array.isArray(v) && v.every((x) => x && typeof x.id === 'string' && Array.isArray(x.items))

const same = (a: BagItem, materialId: string, seller: string, product?: string) =>
  a.materialId === materialId && a.seller === seller && (product === undefined || !a.product || a.product === product)

/** The listing a bag item came from. */
export function sellerOf(item: BagItem): Seller | undefined {
  const list = byId(item.materialId)?.sourcing ?? []
  return list.find((s) => s.seller === item.seller && s.product === item.product) ?? list.find((s) => s.seller === item.seller)
}

const qtyOf = (item: BagItem) => item.qty ?? defaultQty(sellerOf(item))

/** Quick saves (wishlist), sample requests (sample bag) and sent requests, remembered in this browser. */
export function SavedProvider({ children }: { children: ReactNode }) {
  const [wishes, setWishes] = useState<WishEntry[]>(readWishes)
  useEffect(() => {
    try {
      window.localStorage.setItem(WISHLIST_KEY, JSON.stringify(wishes))
    } catch {
      /* storage off: kept for this visit only */
    }
  }, [wishes])
  const wishlist = useMemo(() => wishes.map((e) => e.materialId), [wishes])
  const [bag, setBag] = useStored(BAG_KEY, isBag)
  const [storedSent, setSent] = useStored(SENT_KEY, isSent)
  // the example requests keep a current date (3 days ago) instead of the day they were first saved
  const sent = useMemo(
    () => storedSent.map((r) => (isDemoRequest(r.id) ? { ...r, sentAt: demoRequestDate() } : r)),
    [storedSent],
  )

  const wishRef = useRef(wishes)
  wishRef.current = wishes
  const addWish = useCallback(
    (id: string) => setWishes((cur) => (cur.some((e) => e.materialId === id) ? cur : [...cur, newWish(id)])),
    [],
  )
  const removeWish = useCallback((id: string) => {
    const at = wishRef.current.findIndex((e) => e.materialId === id)
    if (at < 0) return null
    const entry = wishRef.current[at]
    setWishes((cur) => cur.filter((e) => e.materialId !== id))
    return { entry, at }
  }, [])
  const restoreWish = useCallback(
    (entry: WishEntry, at: number) =>
      setWishes((cur) => {
        if (cur.some((e) => e.materialId === entry.materialId)) return cur
        const next = [...cur]
        next.splice(Math.min(at, next.length), 0, entry)
        return next
      }),
    [],
  )
  const toggleWishlist = useCallback(
    (id: string) => {
      if (wishRef.current.some((e) => e.materialId === id)) removeWish(id)
      else addWish(id)
    },
    [addWish, removeWish],
  )
  const updateWish = useCallback<Value['updateWish']>(
    (id, patch) => setWishes((cur) => cur.map((e) => (e.materialId === id ? { ...e, ...patch } : e))),
    [],
  )
  const clearWishlist = useCallback(() => {
    setWishes([])
    try {
      window.localStorage.setItem(DEMO_KEY, 'cleared')
    } catch {
      /* storage off */
    }
  }, [])
  const addToBag = useCallback(
    (item: BagItem) =>
      setBag((cur) =>
        cur.some((x) => same(x, item.materialId, item.seller, item.product))
          ? cur
          : [...cur, { ...item, qty: item.qty ?? qtyOf(item) }],
      ),
    [setBag],
  )
  const bagRef = useRef(bag)
  bagRef.current = bag
  const removeFromBag = useCallback(
    (materialId: string, seller: string, product?: string) => {
      const at = bagRef.current.findIndex((x) => same(x, materialId, seller, product))
      if (at < 0) return null
      const item = bagRef.current[at]
      setBag((cur) => cur.filter((x) => !same(x, materialId, seller, product)))
      return { item, at }
    },
    [setBag],
  )
  const restoreToBag = useCallback(
    (item: BagItem, at: number) =>
      setBag((cur) => {
        if (cur.some((x) => same(x, item.materialId, item.seller, item.product))) return cur
        const next = [...cur]
        next.splice(Math.min(at, next.length), 0, item)
        return next
      }),
    [setBag],
  )
  const updateQty = useCallback(
    (materialId: string, seller: string, qty: number, product?: string) =>
      setBag((cur) => cur.map((x) => (same(x, materialId, seller, product) ? { ...x, qty } : x))),
    [setBag],
  )
  const sendBag = useCallback(
    (details: SendDetails) => {
      if (!bag.length) return null
      const req: SentRequest = {
        id: `req-${Date.now()}`,
        sentAt: new Date().toISOString(),
        status: 'requested',
        items: bag.map((x) => ({ ...x, qty: qtyOf(x) })),
        ...details,
      }
      setSent((cur) => [...cur, req])
      setBag([])
      return req
    },
    [bag, setBag, setSent],
  )

  const value = useMemo(
    () => ({
      wishlist,
      wishes,
      inWishlist: (id: string) => wishlist.includes(id),
      toggleWishlist,
      addWish,
      removeWish,
      restoreWish,
      updateWish,
      clearWishlist,
      bag,
      inBag: (materialId: string, seller: string, product?: string) =>
        bag.some((x) => same(x, materialId, seller, product)),
      addToBag,
      removeFromBag,
      restoreToBag,
      updateQty,
      qtyOf,
      sent,
      sendBag,
    }),
    [wishlist, wishes, toggleWishlist, addWish, removeWish, restoreWish, updateWish, clearWishlist, bag, addToBag, removeFromBag, restoreToBag, updateQty, sent, sendBag],
  )
  return <SavedContext.Provider value={value}>{children}</SavedContext.Provider>
}
