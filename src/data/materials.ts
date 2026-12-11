import raw from '../../data/materials.json'

// /data/materials.json is the source of truth. These types describe the
// fields the site reads; everything else in the file is carried along untouched.

export type EvidenceStatus = 'Verified' | 'Research-based' | 'Reported' | 'Unverified' | 'To check'

export type Evidence = {
  claim: string
  source: string
  sourceType: string
  url: string | null
  status: EvidenceStatus
  checked: string | null
}

export type SliderScores = {
  sustainability: number
  affordability: number
  fluidDrape: number
  smallQtyAvailability: number
}

export type Seller = {
  seller: string
  where: string
  product: string
  gsm: string | null
  width: string | null
  priceINRPerMetre: number | null
  smallestCut: string | null
  moq: string | null
  url: string | null
  note: string | null
  checked: string | null
}

export type Material = {
  id: string
  name: string
  alsoCalled: string
  family: string
  leadLine: string
  lenses: {
    basic: {
      composition?: string | null
      gsm: string | null
      drape: string | null
      breathability: string | null
      handFeel: string[] | null
      care?: string | null
    }
    practical: {
      priceINRPerMetre: { min: number | null; max: number | null } | null
      smallestBuy: string | null
      bulkMOQ?: string | null
      leadTime?: string | null
      whereMade: string | null
      availableInIndia: string | null
    }
    application?: { garments?: string | null; techniques?: string | null; avoid?: string | null }
    sustainability?: {
      process?: string | null
      certificationsToAskFor?: string | null
      endOfLife?: string | null
    }
    experiment?: { commonIssues?: string | null }
  }
  evidence: Evidence[]
  sourcing: Seller[]
  sliderScoresDraft: SliderScores
  /** 0 = very fluid … about 0.6 = structured; drives the try-on drape */
  drapeSketch?: { stiffness: number; isIllustrative?: boolean }
}

export const STATUS_ORDER: EvidenceStatus[] = [
  'Verified',
  'Research-based',
  'Reported',
  'Unverified',
  'To check',
]
export const dataChecked = raw.checked as string
export const statusLegend = raw.statusLegend as Record<EvidenceStatus, string>
export const materials = raw.materials as unknown as Material[]
export const byId = (id: string) => materials.find((m) => m.id === id)

export const NOT_PUBLISHED = 'not published'

/** Treat empty strings and "Not published" in the data the same as missing. */
export const orMissing = (v: string | null | undefined) =>
  !v || /^not published$/i.test(v.trim()) || v.trim() === '—' ? NOT_PUBLISHED : v

const inr = (n: number) => n.toLocaleString('en-IN')

/** Shown in place of a price when a material isn't sold by the metre (e.g. finished pieces only). */
export const NOT_BY_METRE = 'Not sold by the metre'

/** "₹370–480 / m", or "Not sold by the metre" when there's no metre price but a smallest-buy note. */
export function priceText(m: Material) {
  const p = m.lenses.practical.priceINRPerMetre
  if (p?.min != null && p?.max != null) {
    return p.min === p.max ? `₹${inr(p.min)} / m` : `₹${inr(p.min)}–${inr(p.max)} / m`
  }
  if (p?.min != null) return `from ₹${inr(p.min)} / m`
  // the detail ("finished pieces only …") lives on the profile page
  return orMissing(m.lenses.practical.smallestBuy) !== NOT_PUBLISHED ? NOT_BY_METRE : NOT_PUBLISHED
}

export const gsmText = (m: Material) => {
  const g = orMissing(m.lenses.basic.gsm)
  return g === NOT_PUBLISHED ? `gsm ${g}` : `${g} gsm`
}

export const drapeText = (m: Material) => orMissing(m.lenses.basic.drape)

/** High = 4, Very high = 5. Anything else isn't on the scale yet. */
export function breathabilityScore(m: Material): number | null {
  const b = m.lenses.basic.breathability?.trim().toLowerCase()
  if (b === 'very high') return 5
  if (b === 'high') return 4
  if (b === 'medium') return 3
  if (b === 'low') return 2
  return null
}

export const madeInIndia = (m: Material) => m.lenses.practical.availableInIndia === 'Made here'

/** The first sentence or clause, never cut inside brackets or after "e.g." / "i.e.". */
function firstClause(text: string) {
  let depth = 0
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (c === '(') depth++
    else if (c === ')') depth = Math.max(0, depth - 1)
    else if (depth === 0 && c === ';') return text.slice(0, i).trim()
    else if (depth === 0 && c === '.' && /\s/.test(text[i + 1] ?? '') && !/\b(e\.g|i\.e|etc)$/i.test(text.slice(0, i)))
      return text.slice(0, i).trim()
  }
  return text.replace(/\.$/, '').trim()
}

/** The first sentence or clause of whereMade, for the summary on the card back (it wraps to two lines). */
export function whereShort(m: Material) {
  const w = m.lenses.practical.whereMade
  if (!w) return NOT_PUBLISHED
  const first = firstClause(w)
  return first.length > 110 ? first.slice(0, 108).replace(/[\s,]+\S*$/, '') + '…' : first
}

export function evidenceCounts(m: Material) {
  const counts = new Map<EvidenceStatus, number>()
  m.evidence.forEach((e) => counts.set(e.status, (counts.get(e.status) ?? 0) + 1))
  return STATUS_ORDER.filter((s) => counts.has(s)).map((s) => ({ status: s, count: counts.get(s)! }))
}

/** Families in the order they first appear in the data, so new ones show up by themselves. */
export const families = [...new Set(materials.map((m) => m.family))]

/** Terms a person might type for a material: its name, id and alsoCalled entries. */
export function searchTerms(m: Material) {
  const parts = [m.name, m.id.replace(/-/g, ' '), ...m.alsoCalled.split(/[;,]/)]
  return parts
    .flatMap((p) => [p, p.replace(/\(.*?\)/g, ''), ...(p.match(/\((.*?)\)/)?.slice(1) ?? [])])
    .map((p) =>
      p
        .replace(/[™'"]/g, '')
        .replace(/\bgeneric\b/i, '')
        .trim()
        .toLowerCase(),
    )
    .filter((p) => p.length > 2)
}
