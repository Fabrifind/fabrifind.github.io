import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { byId, type Seller } from '../data/materials'
import { defaultQty } from '../material/profile'

const WISHLIST_KEY = 'mf-wishlist'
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

export type SendDetails = Pick<SentRequest, 'deliverTo' | 'note' | 'bulk'>

type Value = {
  wishlist: string[]
  inWishlist: (id: string) => boolean
  toggleWishlist: (id: string) => void
  bag: BagItem[]
  /** without `product`, true if any listing from that seller is in the bag */
  inBag: (materialId: string, seller: string, product?: string) => boolean
  addToBag: (item: BagItem) => void
  removeFromBag: (materialId: string, seller: string, product?: string) => void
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

const isIds = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string')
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
  const [wishlist, setWishlist] = useStored(WISHLIST_KEY, isIds)
  const [bag, setBag] = useStored(BAG_KEY, isBag)
  const [sent, setSent] = useStored(SENT_KEY, isSent)

  const toggleWishlist = useCallback(
    (id: string) => setWishlist((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id])),
    [setWishlist],
  )
  const addToBag = useCallback(
    (item: BagItem) =>
      setBag((cur) =>
        cur.some((x) => same(x, item.materialId, item.seller, item.product))
          ? cur
          : [...cur, { ...item, qty: item.qty ?? qtyOf(item) }],
      ),
    [setBag],
  )
  const removeFromBag = useCallback(
    (materialId: string, seller: string, product?: string) =>
      setBag((cur) => cur.filter((x) => !same(x, materialId, seller, product))),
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
      inWishlist: (id: string) => wishlist.includes(id),
      toggleWishlist,
      bag,
      inBag: (materialId: string, seller: string, product?: string) =>
        bag.some((x) => same(x, materialId, seller, product)),
      addToBag,
      removeFromBag,
      updateQty,
      qtyOf,
      sent,
      sendBag,
    }),
    [wishlist, toggleWishlist, bag, addToBag, removeFromBag, updateQty, sent, sendBag],
  )
  return <SavedContext.Provider value={value}>{children}</SavedContext.Provider>
}
