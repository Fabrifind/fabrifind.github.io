/*
 * ─────────────────────────── EXAMPLE DATA ───────────────────────────
 * The wishlist shown to the demo user, Dhvani Patel, on a first visit.
 * None of this is real: it only fills the Wishlist page so there is something to see.
 *
 * To change it: edit DEMO_WISHLIST below (material ids come from data/materials.json).
 * To turn it off for everyone: make DEMO_WISHLIST an empty list.
 * To clear it in one browser: the "Clear example data" link at the bottom of /wishlist.
 * ─────────────────────────────────────────────────────────────────────
 */

import { byId } from './materials'
import { DEMO_PROFILE } from './demoUser'

export type DemoWish = {
  materialId: string
  /** saved this many days before the first visit */
  daysAgo: number
  /** "Why I saved this…" */
  note?: string
  /**
   * EXAMPLE price drop: the ₹ / m it cost when saved. Set it higher than the
   * material's current lowest price and the card shows "Price dropped · ₹X less".
   * Leave it out to use today's price (no alert).
   */
  priceWhenSaved?: number
  /** EXAMPLE alert: shows "Back in stock" on the card */
  backInStock?: boolean
}

export const DEMO_USER = DEMO_PROFILE.name

export const DEMO_WISHLIST: DemoWish[] = [
  // alert 1 of 2: price dropped (today's lowest is ₹370 / m, so ₹40 less)
  { materialId: 'tencel', daysAgo: 2, priceWhenSaved: 410 },
  { materialId: 'linen', daysAgo: 3, note: 'Could work for the summer jury dress' },
  // alert 2 of 2: back in stock
  { materialId: 'eri-silk', daysAgo: 5, backInStock: true, note: 'Check drape with a sample first' },
  { materialId: 'handloom-cotton', daysAgo: 8 },
  { materialId: 'banana', daysAgo: 11 },
  { materialId: 'lotus', daysAgo: 13 },
]

/** Today's lowest ₹ / m for a material, or null when no price is published. */
export const currentPrice = (materialId: string) => byId(materialId)?.lenses.practical.priceINRPerMetre?.min ?? null
