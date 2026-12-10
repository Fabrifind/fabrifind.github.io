// The two ways of browsing: same materials, different emphasis.
// Everything you might want to tune per mode lives in this one file.

import type { Material } from '../data/materials'
import { smallestShort } from '../material/profile'
import type { Priorities } from '../ranking'

export type Mode = 'student' | 'brand'

/** The material-page blocks that can open first (their "show more" already expanded). */
export type BlockKey = 'behaviour' | 'sourcing' | 'uses' | 'sustainability'

type ModeDef = {
  /** the word in the top bar */
  label: string
  /** "use <short> defaults" in the priorities panel */
  short: string
  /** the paper toast after switching */
  toast: string
  /** starting values for "what matters to me" (0–100; drape -100 flowy … 100 structured) */
  priorities: Priorities
  /** label for the availability slider; what it scores is set by `availability` below */
  availabilityLabel: string
  /** 'small' scores smallQtyAvailability, 'bulk' scores bulkScore() */
  availability: 'small' | 'bulk'
  /** profile blocks shown expanded */
  openBlocks: BlockKey[]
  /** the main button on each seller in "Where to buy" */
  primaryAction: 'sample' | 'quote'
  /** example briefs under the landing question, shown first; the shared EXAMPLE_CHIPS follow */
  chips: string[]
}

export const MODES: Record<Mode, ModeDef> = {
  student: {
    label: 'Design Student',
    short: 'student',
    toast: 'Showing prices and quantities for students',
    priorities: { sustainability: 50, affordability: 80, smallQty: 80, drape: 0 },
    availabilityLabel: 'Small cuts available',
    availability: 'small',
    openBlocks: ['behaviour', 'uses'],
    primaryAction: 'sample',
    chips: [
      'a flowy dress for my jury',
      'under ₹400 a metre',
      'available in small cuts',
      'a breathable summer shirt',
      'falls like silk',
      'good for natural dyeing',
    ],
  },
  brand: {
    label: 'Brand & Designer',
    short: 'brand',
    toast: 'Showing bulk quantities and quotes for brands',
    priorities: { sustainability: 80, affordability: 50, smallQty: 80, drape: 0 },
    availabilityLabel: 'Available in bulk',
    availability: 'bulk',
    openBlocks: ['sourcing', 'sustainability'],
    primaryAction: 'quote',
    chips: [
      'breathable shirting, 300 m',
      'made in India',
      'a plant-based silk alternative',
      'from agricultural waste',
      'handwoven',
      'something that holds structure',
    ],
  },
}

/** Example briefs shown in both modes, after the mode's own (duplicates dropped). */
export const EXAMPLE_CHIPS = [
  'a breathable summer shirt',
  'something that holds structure',
  'falls like silk',
  'light and airy',
  'made in India',
  'handwoven',
  'from agricultural waste',
  'under ₹400 a metre',
  'available in small cuts',
  'good for natural dyeing',
  'a plant-based silk alternative',
  'leather-like but plant-based',
]

/** How many example briefs the landing shows (two rows on a laptop). */
export const CHIP_COUNT = 10

/** The mode's briefs first, then the shared ones it doesn't already have, up to CHIP_COUNT. */
export const chipsFor = (mode: Mode) => [...new Set([...MODES[mode].chips, ...EXAMPLE_CHIPS])].slice(0, CHIP_COUNT)

export const DEFAULT_MODE: Mode = 'student'
export const isMode = (v: unknown): v is Mode => v === 'student' || v === 'brand'
export const otherMode = (m: Mode): Mode => (m === 'student' ? 'brand' : 'student')

/* ─────────────────────────── bulk availability ─────────────────────────── */

/**
 * 1–5: how easy it is to buy in bulk.
 *   5  a stated MOQ and a seller listing a pack, wholesale or bulk option
 *   4  a stated MOQ (any number of metres)
 *   2  "on request"
 *   1  special order, finished pieces only, or nothing stated
 */
export function bulkScore(m: Material) {
  const moq = m.lenses.practical.bulkMOQ ?? ''
  const small = m.lenses.practical.smallestBuy ?? ''
  if (!moq.trim() || /special order|finished/i.test(`${moq} ${small}`)) return 1
  if (/on request/i.test(moq)) return 2
  if (!/\d/.test(moq)) return 2
  const sellerBulk = m.sourcing.some((s) =>
    /wholesale|bulk|pack|\d{2,}\s*m\b/i.test(`${s.moq ?? ''} ${s.smallestCut ?? ''} ${s.product} ${s.note ?? ''}`),
  )
  return sellerBulk ? 5 : 4
}

/* ─────────────────────────── short card text ─────────────────────────── */

/** Card-front length; anything longer is cut with an ellipsis (the back has the full text). */
export const CARD_LINE_MAX = 30

/** "Bulk mills 300 m+" → "bulk 300 m+", "Weeks to months" → "weeks–months", "7–10 working days" → "7–10 days". */
export function shortLabel(text: string | null | undefined) {
  if (!text?.trim()) return ''
  return text
    .trim()
    .replace(/\s*\(.*?\)/g, '')
    .replace(/;.*$/, '')
    .replace(/^bulk (mills|pricing)( above)?/i, 'bulk')
    .replace(/^(bulk|wholesale) above/i, '$1')
    .replace(/^mills often/i, 'mills')
    .replace(/^wholesale packs of/i, 'packs of')
    .replace(/\bworking days\b/i, 'days')
    .replace(/\s*retail$/i, '')
    .replace(/(\w+) to (\w+)/i, '$1–$2')
    .replace(/^Varies$/i, 'varies')
    // lower-case the everyday words, never a place name ("Surat/Mumbai …")
    .replace(/^(Bulk|Mills|Wholesale|Packs|Special|Weeks|Days|Varies)\b/, (w) => w.toLowerCase())
}

export const clip = (s: string, max = CARD_LINE_MAX) => (s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s)

/**
 * The card front's second line (the first is always the price per metre).
 *   student: the smallest cut, "from 0.5 m"
 *   brand:   bulk MOQ + lead time, "bulk 300 m+ · 7–10 days"
 * `full` is the untrimmed text, shown on the card back when the front is cut short.
 */
export function cardLine(m: Material, mode: Mode): { text: string; full: string } {
  if (mode === 'student') {
    const s = smallestShort(m) ?? ''
    const text = /^\d/.test(s) ? `from ${s}` : s
    return { text: clip(text), full: text }
  }
  const p = m.lenses.practical
  const text = [shortLabel(p.bulkMOQ), shortLabel(p.leadTime)].filter(Boolean).join(' · ')
  const full = [p.bulkMOQ, p.leadTime].filter((x) => x?.trim()).join(' · ')
  return { text: clip(text), full }
}
