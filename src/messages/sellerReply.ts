import { materials, type Material, type Seller } from '../data/materials'
import { readSearch } from '../ranking'
import { inrText, sellerName, sellsPieces } from '../material/profile'
import { STEPS, dayWord, trackAt, type TrackNow } from '../saved/tracking'
import type { Tracked } from '../saved/SavedContext'

/**
 * Replies in a seller thread. These are real shops, so the reply never speaks as the
 * seller: it comes from Fabrifind and says only what the seller's listing in the
 * library says. Anything the listing doesn't cover is said plainly, with a link to it.
 */

export type ListingReply = { text: string; link?: { to: string; label: string; external?: boolean } }

type Listing = { m: Material; s: Seller }

/** Every listing a seller has in the library. */
export const listingsOf = (seller: string): Listing[] =>
  materials.flatMap((m) => m.sourcing.filter((s) => s.seller === seller).map((s) => ({ m, s })))

const present = (v: string | null | undefined): v is string => !!v && !/^(not published|—|-|–|ask)$/i.test(v.trim())
const name = (m: Material) => m.name.replace(/\s*\(.*?\)/g, '').trim()
const lowName = (m: Material) => {
  const n = name(m)
  return /^tencel/i.test(n) ? n : n.charAt(0).toLowerCase() + n.slice(1)
}
const checked = (s: Seller) =>
  s.checked ? new Date(`${s.checked}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : null

function linkTo({ m, s }: Listing): ListingReply['link'] {
  return s.url
    ? { to: s.url, label: `Open ${sellerName(s.seller)}’s listing`, external: true }
    : { to: `/material/${m.id}/sellers`, label: 'See the listing' }
}

/** Which listing a message is about: one it names, the one quoted or sampled, or the only one. */
function pick(all: Listing[], text: string, hint: string | null): Listing[] {
  const named = readSearch(text).named.map((m) => m.id)
  const byName = all.filter((l) => named.includes(l.m.id))
  if (byName.length) return byName
  if (hint) {
    const h = all.filter((l) => l.m.id === hint)
    if (h.length) return h
  }
  return all
}

const PAY = /\b(pay|paying|payment|payments|cash on delivery|cod|upi|gpay|google pay|phonepe|paytm|card|credit|debit|emi|net ?banking|bank transfer|advance|refund|refunds|return|returns|exchange)\b/
const DELIVERY = /\b(how long|deliver\w*|receive|arrive\w*|ship\w*|dispatch\w*|reach|courier|when will|lead time|track\w*|days?|weeks?)\b/
const QTY = /(\d+(?:\.\d+)?)\s*(?:m|mtrs?|metres?|meters?)\b/
const PRICE = /\b(price|cost|how much|rate|total|quote|₹|rs|rupees?)\b|₹/
const CUT = /\b(smallest|minimum|min|moq|least|half a metre|half metre|0\.5|sample size|cut)\b/
const SPEC = /\b(gsm|weight|width|wide|heavy|thick|thin|composition|blend|100%|pure|made of|fibre|fiber)\b/
const COLOUR = /\b(colou?rs?|shades?|dyed|undyed|natural|greige|white|black|print\w*)\b/
const CARE = /\b(wash\w*|care|iron\w*|shrink\w*|dry ?clean\w*|clean\w*|bleed\w*)\b/
const CERT = /\b(certif\w*|gots|oeko\S*|organic|silk mark|handloom mark|fsc|genuine|authentic|real)\b/
const STOCK = /\b(stock|available|availability|in store|have it|have any|sold out|still sell)\b/
const HELLO = /^\s*(hi|hello|hey|namaste|good (morning|afternoon|evening))\b[\s!.,]*$/i

/**
 * The reply to one message in a seller thread.
 * `hint` is the material of a quote or sample with this seller; `requests` are your sent requests.
 */
export function sellerReply(seller: string, message: string, hint: string | null, requests: Tracked[], now = Date.now()): ListingReply {
  const all = listingsOf(seller)
  const who = sellerName(seller)
  const q = ` ${message.toLowerCase().replace(/[’']/g, "'").replace(/(\d),(?=\d)/g, '$1')} `
  if (!all.length)
    return { text: `Fabrifind doesn’t have a listing from ${who} in its library, so it can’t answer from one. Ask them directly on their own site.` }

  const these = pick(all, message, hint)
  const one = these[0]
  const many = these.length > 1
  const label = (l: Listing) => `${lowName(l.m)} (${l.s.product})`
  const lines: string[] = []

  // 1. payment first, so "cash on delivery" isn't read as a delivery question
  if (PAY.test(q)) {
    const returns = /\b(refund|return|exchange)/.test(q)
    return {
      text: returns
        ? `${who}’s listing in the Fabrifind library doesn’t include a returns or refund policy. Check it on their site before you order.`
        : `${who}’s listing doesn’t say which payment methods they take, or whether cash on delivery is offered. Fabrifind doesn’t handle payment, so check at checkout on their site or ask them there.`,
      link: linkTo(one),
    }
  }

  if (HELLO.test(message)) {
    return {
      text: `Hi! I’m Fabrifind. ${who} hasn’t joined Fabrifind, so I answer from their listing in the library: price, smallest cut, GSM and width, care and certificates. Ask away.`,
    }
  }

  // 2. delivery and timing: your tracked sample, then the lead time the library lists
  if (DELIVERY.test(q) && !QTY.test(q)) {
    const mine = requests
      .flatMap((r) => r.items.filter((it) => it.seller === seller).map((it) => ({ r, it, t: trackAt(r.track, now) })))
      .sort((a, b) => b.r.sentAt.localeCompare(a.r.sentAt))
    if (mine.length) {
      const { it, t } = mine[0]
      const m = materials.find((x) => x.id === it.materialId)
      lines.push(sampleLine(m ? lowName(m) : 'your sample', it.qty, t, now))
    }
    const lead = one.m.lenses.practical.leadTime
    lines.push(
      lead
        ? `For an order of ${lowName(one.m)}, the library lists a usual lead time of ${lead.toLowerCase()}. ${who}’s listing doesn’t give a delivery date for your city, so confirm it with them.`
        : `${who}’s listing doesn’t give a delivery time, so confirm it with them.`,
    )
    return { text: lines.join('\n\n'), link: linkTo(one) }
  }

  // 3. a price for a number of metres
  const qty = q.match(QTY)
  if (qty && (PRICE.test(q) || q.trim().split(/\s+/).length <= 6)) {
    const metres = Number(qty[1])
    these.slice(0, 3).forEach((l) => {
      const p = l.s.priceINRPerMetre
      if (sellsPieces(l.s) || p == null) {
        lines.push(`${cap(label(l))}: no price per metre on the listing${present(l.s.smallestCut) ? ` (${l.s.smallestCut.toLowerCase()})` : ''}.`)
        return
      }
      const cut = present(l.s.smallestCut) ? l.s.smallestCut : null
      lines.push(
        `${cap(label(l))}: ${inrText(p)}/m, so ${metres} m comes to about ${inrText(p * metres)} before delivery and taxes${cut ? `. The smallest cut listed is ${cut.toLowerCase()}` : ''}.`,
      )
    })
    lines.push(`That’s the price on the listing${checked(one.s) ? ` when it was checked on ${checked(one.s)}` : ''}; the seller’s current price may differ.`)
    return { text: lines.join('\n\n'), link: linkTo(one) }
  }

  // 4. what the listing holds
  if (CUT.test(q)) {
    these.slice(0, 3).forEach((l) =>
      lines.push(
        `${cap(label(l))}: ${present(l.s.smallestCut) ? `smallest cut ${l.s.smallestCut.toLowerCase()}` : 'smallest cut not listed'}${present(l.s.moq) ? `, bulk ${l.s.moq.toLowerCase()}` : ''}.`,
      ),
    )
    if (these.some((l) => !present(l.s.smallestCut))) lines.push('Where it isn’t listed, ask the seller.')
    return { text: lines.join('\n\n'), link: linkTo(one) }
  }
  if (SPEC.test(q)) {
    these.slice(0, 3).forEach((l) => {
      const bits = [
        present(l.s.gsm) && /\d/.test(l.s.gsm) ? `${l.s.gsm} gsm` : 'GSM not listed',
        present(l.s.width) ? `${l.s.width} wide` : 'width not listed',
      ]
      lines.push(`${cap(label(l))}: ${bits.join(', ')}.${l.s.note ? ` Listing note: ${l.s.note}` : ''}`)
    })
    lines.push(`The library has ${lowName(one.m)} as ${one.m.lenses.basic.composition?.toLowerCase() ?? 'composition not listed'}; check the seller’s own composition before you order.`)
    return { text: lines.join('\n\n'), link: linkTo(one) }
  }
  if (COLOUR.test(q)) {
    const said = these.filter((l) => /greige|natural|undyed|solids|dyed|print/i.test(`${l.s.product} ${l.s.note ?? ''}`))
    lines.push(
      said.length
        ? `The listing describes it as “${said[0].s.product}”. It doesn’t list other colours, so ask ${who} what shades they have.`
        : `${who}’s listing in the library doesn’t list colours, so ask them what shades they have.`,
    )
    return { text: lines.join('\n\n'), link: linkTo(one) }
  }
  if (CARE.test(q)) {
    const care = one.m.lenses.basic.care
    lines.push(care ? `The library’s care for ${lowName(one.m)}: ${care.toLowerCase()}.` : `The library doesn’t list care for ${lowName(one.m)}.`)
    if (one.m.lenses.experiment?.commonIssues) lines.push(`Watch for ${one.m.lenses.experiment.commonIssues.toLowerCase()}. Wash-test your sample first.`)
    lines.push(`${who}’s listing doesn’t add its own care instructions.`)
    return { text: lines.join('\n\n'), link: linkTo(one) }
  }
  if (CERT.test(q)) {
    const ask = one.m.lenses.sustainability?.certificationsToAskFor
    lines.push(`${who}’s listing in the library doesn’t show any certificates, and Fabrifind doesn’t check them.`)
    if (ask) lines.push(`For ${lowName(one.m)}, the library suggests asking for: ${ask}.`)
    if (one.s.note) lines.push(`Listing note: ${one.s.note}`)
    return { text: lines.join('\n\n'), link: linkTo(one) }
  }
  if (STOCK.test(q)) {
    lines.push(
      `Fabrifind can’t see ${who}’s live stock. The listing${checked(one.s) ? ` was there when checked on ${checked(one.s)}` : ' is in the library'}, so ask them, or check their site, before you order.`,
    )
    return { text: lines.join('\n\n'), link: linkTo(one) }
  }
  if (PRICE.test(q)) {
    these.slice(0, 3).forEach((l) =>
      lines.push(`${cap(label(l))}: ${l.s.priceINRPerMetre != null && !sellsPieces(l.s) ? `${inrText(l.s.priceINRPerMetre)}/m` : 'no price per metre listed'}.`),
    )
    lines.push(`Prices are from the listing${checked(one.s) ? ` checked on ${checked(one.s)}` : ''}; confirm with the seller.`)
    return { text: lines.join('\n\n'), link: linkTo(one) }
  }

  // 5. not in the listing
  return {
    text: `${who}’s listing doesn’t cover that${many ? '' : ` for ${lowName(one.m)}`}. Ask them on their own site; Fabrifind only answers from what the listing says.`,
    link: linkTo(one),
  }
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** "Your 0.5 m hemp sample is out for delivery, expected today (estimated)." */
export function sampleLine(what: string, qty: number, t: TrackNow, now = Date.now()) {
  const step = STEPS[t.index].label.toLowerCase()
  if (t.delivered) return `Your ${qty} m ${what} sample was delivered ${dayWord(t.expected, now)}.`
  return `Your ${qty} m ${what} sample is ${t.index === 0 ? 'requested' : step}, expected ${dayWord(t.expected, now)} (estimated, prototype tracking).`
}

/** Four ready-made questions above the message box. */
export const SELLER_QUESTIONS = ['How long will it take to receive the fabric?', 'How much for 5 m?', 'What’s the smallest cut?', 'Can I pay cash on delivery?']
