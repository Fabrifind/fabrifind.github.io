import type { Material } from '../data/materials'
import { bulkScore } from '../config/modes'
import type { Qty } from '../welcome/tag'

/*
 * How much of a material you can buy, read from the seller data that's already
 * in data/materials.json (lenses.practical.smallestBuy, .bulkMOQ and each
 * seller's smallestCut / moq). No new data: these only turn that text into numbers.
 */

const metres = (text: string | null | undefined) => {
  const m = (text ?? '').replace(/,/g, '').match(/(\d+(?:\.\d+)?)(?:\s*[–-]\s*\d+(?:\.\d+)?)?\s*m\b/)
  return m ? Number(m[1]) : null
}

export type Availability = {
  /** smallest cut on sale, in metres (null: finished pieces or special order only) */
  smallCut: number | null
  /** the bulk minimum order, in metres (null when none is stated) */
  minOrder: number | null
  /** bulk is offered (a stated minimum, or "on request") */
  bulk: boolean
  bulkOnRequest: boolean
  specialOrder: boolean
}

export function availability(m: Material): Availability {
  const p = m.lenses.practical
  const cuts = [p.smallestBuy, ...m.sourcing.map((s) => s.smallestCut)].map(metres).filter((n): n is number => n != null)
  const special = /special order|finished/i.test(`${p.smallestBuy ?? ''} ${p.bulkMOQ ?? ''}`)
  const swatch = /swatch/i.test(p.smallestBuy ?? '')
  const minOrder = special ? null : metres(p.bulkMOQ)
  const onRequest = /on request/i.test(p.bulkMOQ ?? '')
  return {
    smallCut: cuts.length ? Math.min(...cuts) : swatch ? 0.25 : null,
    minOrder,
    bulk: !special && (minOrder != null || onRequest),
    bulkOnRequest: onRequest && minOrder == null,
    specialOrder: special,
  }
}

/** The small tags on a card for brands: "bulk available", "small cuts only", "minimum 100 m". */
export function availabilityTags(m: Material): string[] {
  const a = availability(m)
  if (a.specialOrder) return ['special order']
  const tags: string[] = []
  if (a.minOrder != null) tags.push('bulk available')
  else if (a.bulkOnRequest) tags.push('bulk on request')
  else if (a.smallCut != null) tags.push('small cuts only')
  if (a.minOrder != null) tags.push(`minimum ${a.minOrder.toLocaleString('en-IN')} m`)
  return tags
}

/* ─────────────── the availability filter on Results ─────────────── */

export type AvailFilter = 'any' | Qty

export const AVAIL_FILTERS: { value: AvailFilter; label: string }[] = [
  { value: 'any', label: 'Any amount' },
  { value: 'samples', label: 'A few samples (under 2 m)' },
  { value: 'small', label: 'Small batch (2 to 20 m)' },
  { value: 'medium', label: 'Medium batch (20 to 100 m)' },
  { value: 'bulk', label: 'Bulk (100 m and more)' },
]

export const isAvailFilter = (v: unknown): v is AvailFilter => AVAIL_FILTERS.some((f) => f.value === v)

/** Can a seller supply this much? */
export function supplies(m: Material, need: AvailFilter) {
  if (need === 'any') return true
  const a = availability(m)
  switch (need) {
    case 'samples':
      return a.smallCut != null && a.smallCut <= 2
    case 'small':
      // sold by the metre, or a bulk minimum within the batch
      return a.smallCut != null || (a.minOrder != null && a.minOrder <= 20)
    case 'medium':
      return a.bulkOnRequest || (a.minOrder != null && a.minOrder <= 100)
    case 'bulk':
      return a.bulk
  }
}

/** 0–1 for "sort by availability": bulk supply first (brands). */
export const availabilityRank = (m: Material) => bulkScore(m)
