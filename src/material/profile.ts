import { NOT_PUBLISHED, orMissing, type Material, type Seller } from '../data/materials'

const inr = (n: number) => n.toLocaleString('en-IN')

/** "₹370–480 / m", or null when the data has no metre price. */
export function metrePrice(m: Material) {
  const p = m.lenses.practical.priceINRPerMetre
  if (p?.min != null && p?.max != null) {
    return p.min === p.max ? `₹${inr(p.min)} / m` : `₹${inr(p.min)}–${inr(p.max)} / m`
  }
  if (p?.min != null) return `from ₹${inr(p.min)} / m`
  return null
}

/** The hero price: the metre range, otherwise the full smallest-buy text. */
export const heroPrice = (m: Material) => metrePrice(m) ?? orMissing(m.lenses.practical.smallestBuy)

/**
 * For a material with no metre price but a smallest-buy note: that note in sentence case,
 * "Finished pieces only (scarves ₹18,000+)" → "Available as finished pieces only (scarves from ₹18,000)".
 * Null when it has a metre price or nothing published.
 */
export function notByMetreDetail(m: Material) {
  if (metrePrice(m)) return null
  const s = orMissing(m.lenses.practical.smallestBuy)
  if (s === NOT_PUBLISHED) return null
  const text = s.trim().replace(/₹([\d,]+)\+/g, 'from ₹$1')
  if (/^finished/i.test(text)) return `Available as ${text.charAt(0).toLowerCase()}${text.slice(1)}`
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** "1 m (retail sellers)" → "1 m". */
export function smallestShort(m: Material) {
  const s = m.lenses.practical.smallestBuy
  if (!s) return null
  const short = s.replace(/\s*\(.*?\)\s*/g, ' ').trim()
  return short.charAt(0).toLowerCase() + short.slice(1)
}

export const sellerCount = (m: Material) => `${m.sourcing.length} ${m.sourcing.length === 1 ? 'seller' : 'sellers'}`

/** "2026-11-03" → "3 Nov 2026". */
export function dateText(iso: string | null | undefined) {
  if (!iso) return null
  const d = new Date(`${iso}T00:00:00`)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

const present = (v: string | null | undefined) => orMissing(v) !== NOT_PUBLISHED

/** "130–160 gsm · 58 in · smallest cut 1 m", skipping anything not listed. */
export function sellerDetails(s: Seller) {
  const parts: string[] = []
  if (present(s.gsm)) parts.push(/^[~\d]/.test(s.gsm!) ? `${s.gsm} gsm` : `gsm ${s.gsm!.toLowerCase()}`)
  if (present(s.width)) parts.push(s.width!)
  if (present(s.smallestCut)) parts.push(`smallest cut ${s.smallestCut!.toLowerCase()}`)
  return parts.join(' · ')
}

export const sellerPrice = (s: Seller) =>
  s.priceINRPerMetre != null ? `₹${inr(s.priceINRPerMetre)} / m` : 'price on request'

/** whereMade as short route steps: split at sentences and semicolons. */
export function routeSteps(m: Material) {
  const w = m.lenses.practical.whereMade
  if (!w) return []
  return w
    .split(/(?<=\.)\s+|;\s+/)
    .map((p) => p.trim().replace(/\.$/, ''))
    .filter(Boolean)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
}

/** Latest "checked" date across the seller listings. */
export function sellersChecked(m: Material) {
  const dates = m.sourcing.map((s) => s.checked).filter((d): d is string => !!d)
  return dates.sort()[dates.length - 1] ?? null
}

/* ─────────────────────────── seller cards & sample bag ─────────────────────────── */

export const inrText = (n: number) => `₹${inr(Math.round(n))}`

/** "(listed seller)" → "Listed seller": display only, the data keeps its own spelling. */
export function sellerName(name: string) {
  const s = name.trim().replace(/^\((.*)\)$/, '$1').trim()
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/** A seller-card row value: "not listed" for null / "—", otherwise lower-cased first letter ("Ask" → "ask"). */
export function sellerValue(v: string | null | undefined) {
  const s = v?.trim()
  if (!s || /^[—–-]$/.test(s)) return 'not listed'
  return s.charAt(0).toLowerCase() + s.slice(1)
}

/** Sellers of finished pieces (or made-to-order work) don't sell by the metre. */
export const sellsPieces = (s: Seller) => /finished|listed piece|made to order/i.test(s.smallestCut ?? '')

/** Sold only as a fixed pack, e.g. "10 m pack": the sample is the whole pack. */
export function packMetres(s: Seller) {
  const c = s.smallestCut ?? ''
  if (!/pack/i.test(c)) return null
  const n = parseFloat(c.match(/\d+(\.\d+)?/)?.[0] ?? '')
  return Number.isFinite(n) ? n : null
}

/** The smallest cut as metres ("0.5 m (₹500)" → 0.5), or null when it isn't a number. */
export function cutMetres(s: Seller) {
  const m = (s.smallestCut ?? '').match(/^\s*~?(\d+(\.\d+)?)\s*m\b/i)
  return m ? parseFloat(m[1]) : null
}

/** Starting sample length: the smallest cut when it's a number, otherwise 1 m. */
export const defaultQty = (s: Seller | undefined) => (s ? cutMetres(s) ?? 1 : 1)
