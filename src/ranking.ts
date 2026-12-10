// How a search is read and how results are ordered. Everything to tune is in
// this one file: the keyword map, the weights, and the score formula at the end.

import { config } from './config'
import { breathabilityScore, madeInIndia, materials, searchTerms, type Material } from './data/materials'
import { MODES, bulkScore, type Mode } from './config/modes'

/* ─────────────────────────── weights ─────────────────────────── */

/** How much a matched interpretation tag counts (each tag scores a material 0–1). */
const TAG_WEIGHT = 1.5
/** How much the priority sliders count (each slider scores a material 0–1, times its importance). */
export const PRIORITY_WEIGHT = 2
/** A material named in the search always goes first. */
const NAMED_BONUS = 100

/* ─────────────────────────── priorities ─────────────────────────── */

export type Priorities = {
  /** 0–100: how much it matters */
  sustainability: number
  affordability: number
  smallQty: number
  /**
   * twoEnded:   -100 (flowy) … 0 (doesn't matter) … 100 (structured)
   * importance: 0–100, how much a fluid drape matters
   */
  drape: number
}

/** Starting values for a mode (set in config/modes.ts). */
export const defaultPriorities = (mode: Mode): Priorities => ({ ...MODES[mode].priorities })

/** The short URL keys for each priority. */
export const PRIORITY_KEYS = { sustainability: 's', affordability: 'a', smallQty: 'sm', drape: 'd' } as const

/* ─────────────────────────── keyword map ─────────────────────────── */

const s01 = (score: number | null | undefined) => (score == null ? 0 : (score - 1) / 4)

/** 0–1 for the availability slider: small cuts for students, bulk for brands. */
export const availabilityScore = (m: Material, mode: Mode) =>
  MODES[mode].availability === 'bulk' ? s01(bulkScore(m)) : s01(m.sliderScoresDraft?.smallQtyAvailability)

function gsmMid(m: Material) {
  const nums = (m.lenses.basic.gsm ?? '').match(/\d+/g)?.map(Number)
  return nums?.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null
}

const hasFeel = (m: Material, ...words: string[]) =>
  (m.lenses.basic.handFeel ?? []).some((f) => words.some((w) => f.toLowerCase().includes(w)))

export type TagDef = {
  id: string
  /** shown in the "how we read it" row */
  label: string
  /** whole words (or short phrases) that switch the tag on */
  words: string[]
  /** 0–1: how well a material fits. Omit for words we understand but have nothing to match yet. */
  score?: (m: Material) => number
}

export const TAGS: TagDef[] = [
  {
    id: 'breathable',
    label: 'breathable',
    words: ['breathable', 'breathe', 'humid', 'airy', 'cool'],
    score: (m) => Math.max(0, ((breathabilityScore(m) ?? 3) - 3) / 2),
  },
  {
    id: 'light',
    label: 'light weight',
    words: ['light', 'lightweight', 'sheer', 'thin'],
    score: (m) => {
      const g = gsmMid(m)
      return g == null ? 0 : Math.min(1, Math.max(0, (190 - g) / 110))
    },
  },
  {
    id: 'fluid',
    label: 'fluid drape',
    words: ['flowy', 'flowing', 'flow', 'falls', 'drapey', 'draping', 'slip', 'fluid', 'liquid', 'bias', 'swishy'],
    score: (m) => s01(m.sliderScoresDraft?.fluidDrape),
  },
  {
    id: 'structured',
    label: 'structured',
    words: ['structure', 'structured', 'tailored', 'tailoring', 'crisp', 'holds', 'stiff', 'sharp'],
    score: (m) => 1 - s01(m.sliderScoresDraft?.fluidDrape),
  },
  {
    id: 'soft',
    label: 'soft hand-feel',
    words: ['soft', 'gentle', 'cosy', 'cozy'],
    score: (m) => (hasFeel(m, 'soft') ? 1 : 0),
  },
  {
    id: 'silky',
    label: 'silky',
    words: ['silky', 'silk-like', 'like silk', 'silk alternative', 'sheen', 'shiny', 'lustrous', 'glossy'],
    score: (m) => (hasFeel(m, 'silky', 'sheen') ? 1 : 0),
  },
  {
    id: 'warm',
    label: 'warm',
    words: ['warm'],
    score: (m) => (hasFeel(m, 'warm') ? 1 : 0),
  },
  {
    id: 'india',
    label: 'made in India',
    words: ['local', 'locally', 'indian', 'india', 'handmade', 'handloom'],
    score: (m) =>
      madeInIndia(m) ? 1 : /woven here/i.test(m.lenses.practical.availableInIndia ?? '') ? 0.5 : 0,
  },
  {
    id: 'affordable',
    label: 'affordable',
    words: ['cheap', 'affordable', 'budget', 'inexpensive', 'low cost', 'low-cost'],
    score: (m) => s01(m.sliderScoresDraft?.affordability),
  },
  {
    id: 'sustainable',
    label: 'sustainable',
    words: ['sustainable', 'eco', 'eco-friendly', 'green', 'ethical', 'responsible'],
    score: (m) => s01(m.sliderScoresDraft?.sustainability),
  },
  {
    id: 'smallqty',
    label: 'small amounts',
    words: [
      'sample',
      'samples',
      'small batch',
      'small amount',
      'small amounts',
      'small cut',
      'small cuts',
      'one-off',
      'prototype',
    ],
    score: (m) => s01(m.sliderScoresDraft?.smallQtyAvailability),
  },
  {
    id: 'plant',
    label: 'plant fibres',
    words: ['plant-based', 'plant based', 'plant', 'vegan', 'cruelty-free'],
    score: (m) => (m.family === 'Animal protein fibre' ? 0 : 1),
  },
  {
    id: 'handwoven',
    label: 'handwoven',
    words: ['handwoven', 'hand-woven', 'hand woven', 'handloom', 'handspun', 'hand-spun'],
    score: (m) => (/hand/i.test(`${m.lenses.sustainability?.process} ${m.lenses.application?.techniques}`) ? 1 : 0),
  },
  {
    id: 'waste',
    label: 'from waste',
    words: ['waste', 'agricultural waste', 'by-product', 'byproduct', 'leftover', 'upcycled'],
    // the stem a farmer would burn, the fuzz left on cotton seeds
    score: (m) => (/waste|linter|left on|otherwise burn/i.test(`${m.lenses.sustainability?.process} ${m.leadLine}`) ? 1 : 0),
  },
  {
    id: 'naturaldye',
    label: 'natural dyeing',
    words: ['natural dye', 'natural dyes', 'natural dyeing', 'naturally dyed'],
    score: (m) => (/natural dy/i.test(m.lenses.application?.techniques ?? '') ? 1 : 0),
  },
  // understood, but nothing in the library matches yet: shown struck through
  {
    id: 'leather',
    label: 'leather-like',
    words: ['leather', 'leather-like', 'leatherlike', 'vegan leather'],
  },
]

/** Garment words are matched against each material's "garments" list in the data. */
const GARMENTS: Record<string, string[]> = {
  dress: ['dress', 'dresses', 'gown'],
  shirt: ['shirt', 'shirts', 'shirting', 'top', 'tops'],
  blouse: ['blouse', 'blouses'],
  trousers: ['trousers', 'trouser', 'pants', 'slacks'],
  jacket: ['jacket', 'jackets', 'blazer', 'coat'],
  kurta: ['kurta', 'kurtas', 'kurti'],
  saree: ['saree', 'sari', 'sarees'],
  scarf: ['scarf', 'scarves', 'stole', 'stoles', 'dupatta'],
  lining: ['lining', 'linings'],
  bag: ['bag', 'bags', 'tote'],
  loungewear: ['loungewear', 'lounge', 'pyjamas', 'nightwear'],
  shawl: ['shawl', 'shawls'],
}

/**
 * Season words: shown as their own tag, and they switch on other tags.
 * Removing the season tag also drops the tags it switched on.
 */
const CONTEXT: Record<string, { words: string[]; implies: string[] }> = {
  summer: { words: ['summer', 'hot', 'tropical'], implies: ['breathable', 'light'] },
  winter: { words: ['winter', 'cold'], implies: ['warm'] },
}

/** Guided-mode answers mapped onto the same vocabulary. */
const GUIDED: Record<string, string> = {
  lightweight: 'light',
  flowing: 'flowing',
  breathable: 'breathable',
  structured: 'structured',
  soft: 'soft',
  dress: 'dress',
  shirt: 'shirt',
  trousers: 'trousers',
  jacket: 'jacket structured',
  local: 'local',
}

/* ─────────────────────────── reading the search ─────────────────────────── */

export type ReadTag = {
  id: string
  label: string
  /** understood but nothing to match against yet */
  noMatch?: boolean
  /** switched on by a season tag rather than typed */
  via?: string
  score?: (m: Material) => number
}

export type Reading = {
  tags: ReadTag[]
  /** materials named in the search, in the order they appear */
  named: Material[]
  /** the search had words but none we understood */
  unrecognised: boolean
  /** a bulk quantity (BULK_FROM m or more) was typed */
  bulkQty: boolean
}

/** "under ₹400 a metre", "below 1,000", "less than rs 500" → the number */
function priceCeiling(q: string) {
  const hit = q
    .toLowerCase()
    .replace(/(\d),(?=\d)/g, '$1')
    .match(/\b(?:under|below|less than|up to|upto|within|max)\s*(?:₹|rs\.?|inr)?\s*(\d{2,6})\b/)
  return hit ? Number(hit[1]) : null
}

/** "300 m", "10 metres", "2.5 meter" → metres. Prices ("under ₹400 a metre") don't count. */
function quantity(q: string) {
  const hit = q
    .toLowerCase()
    .replace(/(\d),(?=\d)/g, '$1')
    .match(/(?:^|[^₹\d.])(\d+(?:\.\d+)?)\s*(?:m|mtrs?|metres?|meters?)\b/)
  return hit ? Number(hit[1]) : null
}

/** Up to here is a small cut; from BULK_FROM up is bulk. */
const SMALL_UPTO = 10
export const BULK_FROM = 100

/** 1 when the cheapest price per metre fits, 0.5 when it's just over, 0 otherwise (or unpriced) */
function underPrice(m: Material, max: number) {
  const min = m.lenses.practical.priceINRPerMetre?.min
  if (min == null) return 0
  return min <= max ? 1 : min <= max * 1.25 ? 0.5 : 0
}

const norm = (s: string) =>
  ` ${s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .replace(/\s+/g, ' ')} `
const hasWord = (text: string, w: string) => text.includes(` ${w} `)

export function readSearch(q: string, guided: string[] = []): Reading {
  const text = norm([q, ...guided.map((g) => GUIDED[g.toLowerCase()] ?? g)].join(' '))
  const tags: ReadTag[] = []
  const add = (t: ReadTag) => !tags.some((x) => x.id === t.id) && tags.push(t)

  // material names first, longest term wins so "organic cotton" beats "cotton"
  const named = materials
    .map((m) => {
      const hit = searchTerms(m)
        .map((t) => norm(t).trim())
        .filter((t) => hasWord(text, t))
        .sort((a, b) => b.length - a.length)[0]
      return hit ? { m, at: text.indexOf(` ${hit} `), len: hit.length } : null
    })
    .filter((x): x is { m: Material; at: number; len: number } => !!x)
    .sort((a, b) => a.at - b.at || b.len - a.len)
    .map((x) => x.m)

  for (const def of TAGS) {
    if (def.words.some((w) => hasWord(text, w)))
      add({ id: def.id, label: def.label, score: def.score, noMatch: !def.score })
  }
  const qty = quantity(q)
  if (qty != null) {
    const kind = qty <= SMALL_UPTO ? 'small' : qty >= BULK_FROM ? 'bulk' : null
    add({
      id: 'qty',
      label: `≈${qty.toLocaleString('en-IN')} m${kind === 'small' ? ' · small cut' : kind === 'bulk' ? ' · bulk' : ''}`,
      score:
        kind === 'small'
          ? (m) => s01(m.sliderScoresDraft?.smallQtyAvailability)
          : kind === 'bulk'
            ? (m) => s01(bulkScore(m))
            : (m) => (s01(m.sliderScoresDraft?.smallQtyAvailability) + s01(bulkScore(m))) / 2,
    })
  }
  const budget = priceCeiling(q)
  if (budget) add({ id: 'price', label: `under ₹${budget.toLocaleString('en-IN')}/m`, score: (m) => underPrice(m, budget) })
  for (const [garment, words] of Object.entries(GARMENTS)) {
    if (words.some((w) => hasWord(text, w)))
      add({
        id: `g-${garment}`,
        label: garment,
        score: (m) => (new RegExp(`\\b${garment}`, 'i').test(m.lenses.application?.garments ?? '') ? 1 : 0),
      })
  }
  for (const [season, c] of Object.entries(CONTEXT)) {
    if (!c.words.some((w) => hasWord(text, w))) continue
    add({ id: `c-${season}`, label: season })
    for (const id of c.implies) {
      const def = TAGS.find((t) => t.id === id)!
      add({ id, label: def.label, score: def.score, via: `c-${season}` })
    }
  }

  // typed qualities first, then garments, then seasons
  const group = (t: ReadTag) => (t.id.startsWith('c-') ? 2 : t.id.startsWith('g-') ? 1 : 0)
  tags.sort((a, b) => group(a) - group(b))

  const unrecognised = text.trim().length > 0 && tags.length === 0 && named.length === 0
  return { tags, named, unrecognised, bulkQty: qty != null && qty >= BULK_FROM }
}

/* ─────────────────────────── scoring ─────────────────────────── */

export function priorityScore(m: Material, p: Priorities, mode: Mode) {
  const sc = m.sliderScoresDraft
  if (!sc) return 0
  let drape = 0
  if (config.drapeMode === 'twoEnded') {
    const fluid = s01(sc.fluidDrape)
    drape = (Math.abs(p.drape) / 100) * (p.drape < 0 ? fluid : 1 - fluid)
  } else {
    drape = (p.drape / 100) * s01(sc.fluidDrape)
  }
  return (
    (p.sustainability / 100) * s01(sc.sustainability) +
    (p.affordability / 100) * s01(sc.affordability) +
    (p.smallQty / 100) * availabilityScore(m, mode) +
    drape
  )
}

export const isOn = (t: ReadTag, removed: Set<string>) => !removed.has(t.id) && !(t.via && removed.has(t.via))

export type Ranked = { material: Material; score: number; named: boolean }

/**
 * Final order = named-material bonus + relevance from the read tags + the
 * priority sliders. Ties keep the data's own order.
 */
export function rank(reading: Reading, removed: Set<string>, p: Priorities, mode: Mode): Ranked[] {
  const active = reading.tags.filter((t) => isOn(t, removed) && t.score)
  const named = reading.named.filter((m) => !removed.has(`m-${m.id}`))
  return materials
    .map((m, i) => {
      const n = named.indexOf(m)
      const relevance = active.reduce((sum, t) => sum + t.score!(m), 0)
      const score =
        (n >= 0 ? NAMED_BONUS * (named.length - n) : 0) +
        TAG_WEIGHT * relevance +
        PRIORITY_WEIGHT * priorityScore(m, p, mode)
      return { material: m, score, named: n >= 0, i }
    })
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .map(({ material, score, named }) => ({ material, score, named }))
}

/* ─────────────────────────── why each card is there ─────────────────────────── */

/**
 * One label per card. The top card is the closest match; then the single most
 * affordable, easiest in small amounts and best-placed made-in-India material
 * each get theirs (never twice, never if they'd be wrong). The rest show
 * their family.
 */
export function contextLabels(ranked: Ranked[], hasSearch: boolean, mode: Mode) {
  const labels = new Map<string, string>()
  ranked.forEach((r) => r.named && labels.set(r.material.id, 'you searched for this'))
  const top = ranked.find((r) => !r.named)
  if (top && !ranked.some((r) => r.named))
    labels.set(top.material.id, hasSearch ? 'closest match' : 'best for your priorities')

  const best = (score: (m: Material) => number, label: string) => {
    const max = Math.max(...ranked.map((r) => score(r.material)))
    // the best-placed card that ties for the top score (so the label is never untrue)
    const pick = ranked.find((r) => score(r.material) === max && !labels.has(r.material.id))
    if (pick) labels.set(pick.material.id, label)
  }
  best((m) => m.sliderScoresDraft?.affordability ?? 0, 'most affordable')
  if (MODES[mode].availability === 'bulk') best(bulkScore, 'easiest in bulk')
  else best((m) => m.sliderScoresDraft?.smallQtyAvailability ?? 0, 'easiest to get in small amounts')
  const india = ranked.find((r) => madeInIndia(r.material) && !labels.has(r.material.id))
  if (india) labels.set(india.material.id, 'made in India')

  return labels
}
