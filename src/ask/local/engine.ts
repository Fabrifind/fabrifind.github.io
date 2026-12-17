/**
 * Ask Fabrifind without an AI key: answers worked out in the browser from
 * data/materials.json, the landing page's own search (ranking.ts), the textile
 * glossary and your saved sample requests. Nothing here invents a price, stock
 * level, certificate or delivery date: when the library doesn't say, the answer
 * says so and points to the listing, the mentors or the community.
 */
import { byId, dataChecked, materials, priceText, type Evidence, type Material, type Seller } from '../../data/materials'
import { isOn, rank, readSearch, type Priorities, type ReadTag, type Reading } from '../../ranking'
import type { Mode } from '../../config/modes'
import { alternativesFor } from '../../material/alternatives'
import { inrText, sellerName, sellsPieces, smallestShort } from '../../material/profile'
import type { CitedSource } from '../api'
import { findTerm, termById, type Term } from './glossary'
import { MEMORY, cleanDescription, isDescription } from './describe'
import { describeAnswer, describeFollowUp, type DescribeExtra, type DescribeState } from './describeAnswer'

/* ─────────────────────────── types ─────────────────────────── */

/** The design brief a conversation is working on; follow-ups change it. */
export type Brief = { parts: string[]; budget: number | null; removed: string[] }
/** What a conversation remembers between questions. */
export type LocalState = { brief?: Brief; focus?: string; shown?: string[]; describe?: DescribeState }

export type FabricPick = { id: string; why: string; compromise?: string }

/** What a locally worked-out answer shows besides its text. */
export type LocalExtra = {
  /** "I read: summer, breathable, light" */
  read?: string[]
  fabrics?: FabricPick[]
  /** "Compare these" and "See every match" under the cards */
  more?: { seeAll: string | null; compare: boolean }
  /** a link to the Compare page for these materials */
  compareIds?: string[]
  /** show your sample tracking under the answer */
  track?: boolean
  /** links to mentors and the community */
  help?: boolean
  suggestions?: string[]
  /** a fabric described from memory: the clues heard and what it could be */
  describe?: DescribeExtra
}

export type LocalAnswer = { text: string; sources: CitedSource[]; extra: LocalExtra; state: LocalState }

export type LocalContext = {
  mode: Mode
  priorities: Priorities
  /** how many samples you've requested (for "where is my sample?") */
  sampleCount: number
}

/* ─────────────────────────── helpers ─────────────────────────── */

const norm = (s: string) =>
  ` ${s
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/(\d),(?=\d)/g, '$1')
    .replace(/[^\p{L}\p{N}\s'₹.-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()} `

/** "Cupro (Bemberg™)" → "Cupro"; "Handloom cotton / khadi" stays. */
export const shortName = (m: Material) => m.name.replace(/\s*\(.*?\)/g, '').trim()
const lower = (m: Material) => {
  const s = shortName(m)
  // keep "Tencel", lower the rest ("Organic cotton" → "organic cotton")
  return /^tencel/i.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1)
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const present = (v: string | null | undefined): v is string => !!v && !/^(not published|—|-|–)$/i.test(v.trim())
const list = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`)
const dayText = (iso: string | null) =>
  iso ? new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : null

/** Numbered sources for one answer: the same source is cited once. */
class Cites {
  list: CitedSource[] = []
  add(s: Omit<CitedSource, 'n'>) {
    const at = this.list.find((x) => x.url === s.url && x.title === s.title)
    if (at) return `[${at.n}]`
    const n = this.list.length + 1
    this.list.push({ ...s, n })
    return `[${n}]`
  }
  lib(m: Material, section: string, url = `/material/${m.id}`) {
    return this.add({ kind: 'library', title: `${shortName(m)} · ${section}`, publisher: 'Fabrifind Material Library', date: dataChecked, url })
  }
  seller(m: Material, s: Seller) {
    return this.add({
      kind: 'library',
      title: s.product,
      publisher: sellerName(s.seller),
      date: s.checked,
      url: s.url ?? `/material/${m.id}/sellers`,
    })
  }
  evidence(m: Material, e: Evidence) {
    return this.add({
      kind: 'library',
      title: e.claim,
      publisher: e.source,
      date: e.checked,
      url: e.url ?? `/material/${m.id}`,
      status: e.status,
    })
  }
}

/** The library's evidence status as an answer label. */
const evidenceLabel = (e: Evidence) =>
  e.status === 'Verified' || e.status === 'Research-based' ? '[Research-Based]' : e.status === 'Reported' ? '[Reported]' : '[To Verify]'

const minPrice = (m: Material) => m.lenses.practical.priceINRPerMetre?.min ?? null
const metreListings = (m: Material) => m.sourcing.filter((s) => !sellsPieces(s) && s.priceINRPerMetre != null)
const fitsBudget = (m: Material, budget: number) => {
  const p = minPrice(m)
  return p != null && p <= budget
}

/** "0.5 m (Suvetah)" → "0.5 m". */
const smallest = (m: Material) => smallestShort(m)

/** Price and smallest cut of one listing, in words. */
function listingLine(s: Seller) {
  const bits: string[] = []
  if (s.priceINRPerMetre != null) bits.push(`${inrText(s.priceINRPerMetre)}/m`)
  else bits.push('price on request')
  if (present(s.gsm) && /\d/.test(s.gsm)) bits.push(`${s.gsm} gsm`)
  if (present(s.width)) bits.push(`${s.width} wide`)
  if (present(s.smallestCut) && !/^ask$/i.test(s.smallestCut)) bits.push(`cut from ${s.smallestCut.toLowerCase()}`)
  else bits.push('smallest cut on request')
  return bits.join(', ')
}

/* ─────────────────────────── reading a question ─────────────────────────── */

type Topic =
  | 'certs'
  | 'sustain'
  | 'care'
  | 'sewing'
  | 'price'
  | 'sellers'
  | 'origin'
  | 'weight'
  | 'breath'
  | 'drape'
  | 'feel'
  | 'uses'
  | 'alts'
  | 'about'

const TOPICS: [Topic, RegExp][] = [
  ['alts', /\b(alternatives?|instead|similar|substitutes?|swap|replace|other options?|something like)\b/],
  ['certs', /\b(certif\w*|gots|oeko\S*|silk mark|handloom mark|fsc|labels?)\b/],
  ['sustain', /\b(sustainab\w*|eco\S*|environment\w*|green|impact|footprint|water|biodegrad\w*|ethical\w*|cruelty\S*|carbon|chemicals?|planet|recycl\w*)\b/],
  ['care', /\b(wash\w*|care|iron\w*|dry ?clean\w*|clean\w*|laundr\w*|shrinks?|shrinkage|bleeds?)\b/],
  ['sewing', /\b(sew\w*|stitch\w*|seams?|needles?|pucker\w*|fray\w*|construct\w*|hems?|interfacing|work with|cut it|cutting)\b/],
  ['price', /\b(price\w*|cost\w*|expensive|cheap\w*|afford\w*|how much|rupees?|budget)\b|₹/],
  ['sellers', /\b(buy|sellers?|shops?|stock\w*|order|where (can|do|to|should) i (get|buy|find|order)|sourcing|suppliers?|purchase|samples?)\b/],
  ['origin', /\b(where (is|does|do|are) (it|they|this)? ?(made|from|come|grown)|origin|grown|produced|comes? from|made in|region|where.*made)\b/],
  ['weight', /\b(gsm|weight|heavy|heavier|thick|thin|sheer|see.through|transparent|opaque)\b/],
  ['breath', /\b(breath\w*|hot|humid\w*|sweat\w*|summer)\b/],
  ['drape', /\b(drape\w*|flow\w*|falls?|hangs?|stiff|structured?|crisp)\b/],
  ['feel', /\b(feels?|feeling|touch|texture|hand|soft\w*|itch\w*|scratch\w*|rough|smooth)\b/],
  ['uses', /\b(use|used|uses|make with|can i make|to make|good for|suits?|suitable|garments?|wear|work for|best for|kurtas?|dress(es)?|shirts?|sarees?|trousers|jackets?|blouses?)\b/],
  ['about', /\b(what is|what's|tell me about|overview|about)\b/],
]

const topicOf = (q: string): Topic | null => TOPICS.find(([, re]) => re.test(q))?.[0] ?? null

/** "under 400", "below ₹1,000", "budget of 500", "max rs 350 a metre" → the number */
function budgetIn(q: string): number | null {
  const hit = q
    .toLowerCase()
    .replace(/(\d),(?=\d)/g, '$1')
    .match(/\b(?:under|below|less than|up to|upto|within|max(?:imum)?|budget(?: of| is)?|no more than|not more than|cheaper than)\s*(?:₹|rs\.?|inr)?\s*(\d{2,6})\b/)
  return hit ? Number(hit[1]) : null
}
const BUDGET_PHRASE = /\b(?:under|below|less than|up to|upto|within|max(?:imum)?|budget(?: of| is)?|no more than|not more than|cheaper than)\s*(?:₹|rs\.?|inr)?\s*\d[\d,]{1,8}\s*(?:(?:a|per|\/)\s*(?:m|metre|meter)\b)?/gi

/** Words for "more of" that the search reads as its own tags. */
const COMPARATIVES: [RegExp, string][] = [
  [/\blighter\b/g, 'light'],
  [/\bsofter\b/g, 'soft'],
  [/\bwarmer\b/g, 'warm'],
  [/\bcooler\b/g, 'cool'],
  [/\bcrisper\b/g, 'crisp'],
  [/\b(drapier|drapey|floatier|floaty)\b/g, 'flowy'],
  [/\bmore structure\b/g, 'structured'],
  [/\bsilkier\b/g, 'silky'],
  [/\bmore eco\b/g, 'eco'],
]
const plainWords = (q: string) => COMPARATIVES.reduce((s, [re, w]) => s.replace(re, w), q.toLowerCase())

/** Tags that cancel each other: the newer one wins. */
const OPPOSITES: Record<string, string> = { fluid: 'structured', structured: 'fluid', light: 'warm', warm: 'light', 'c-summer': 'c-winter', 'c-winter': 'c-summer' }

const GREETING = /^\s*(hi|hello|hey|hiya|namaste|good (morning|afternoon|evening))\b[\s!.]*$/i
const THANKS = /^\s*(thanks?|thank you|thx|ty|great|perfect|ok(ay)?|cool|nice)\b[\s!.]*$/i
const TRACK =
  /\b(where('s| is| are)? (is |are )?(my|the) (sample|samples|order|parcel|package|fabric)|track\w*|has my (sample|order|fabric)|when will (my|the) (sample|samples|fabric|order|parcel) (arrive|come|reach|be delivered|get here)|how long (will|does|would) it take (to|for) (receive|get|arrive|deliver|reach|come)|(receive|get) (the|my) (fabric|sample|samples|order)|delivery status|sample status|status of my)\b/
const CHECK_SAMPLE = /\b(what (should|do) i (check|test|look for|do)|how (do|should) i test|test (a|my|the) (sample|swatch)|when (it|my sample|the sample) arrives?)\b/
const COMPARE = /\b(compare|comparison|vs\.?|versus|difference|differ|better|which is)\b/
const DEFINE = /\b(what('s| is| are| does| do)|define|definition|meaning|mean|means|explain|stand for|stands for)\b/
const PRONOUN = /\b(it|its|it's|this|that|this one|that one|this fabric|that fabric)\b/
const REFINE =
  /^\s*(make (it|them)|more|less|cheaper|lighter|softer|warmer|something|only|prefer|i'?d (prefer|like)|rather|but|and|also|now|maybe|what if|can it be|ideally|go|try)\b/
const DESIGN = /\b(design\w*|collection|making|i'?m making|i want to make|looking for|need (a )?fabric|fabric for|for (a|my|the) )\b/

/** Fabrics people ask about that the library doesn't hold yet, and its nearest ones. */
const NOT_IN_LIBRARY: { words: string[]; name: string; near: string[]; why: string }[] = [
  { words: ['cotton'], name: 'Cotton', near: ['organic-cotton', 'handloom-cotton'], why: 'The library has cotton in two forms' },
  { words: ['polyester', 'poly'], name: 'Polyester', near: ['modal', 'tencel', 'cupro'], why: 'For a smooth, fluid fabric from plant cellulose rather than oil, look at' },
  { words: ['nylon', 'spandex', 'elastane', 'lycra', 'acrylic'], name: 'Synthetic fibres', near: ['modal', 'tencel'], why: 'The library covers plant-based fabrics only. The closest soft, fluid ones are' },
  { words: ['viscose', 'rayon'], name: 'Viscose', near: ['modal', 'tencel', 'cupro'], why: 'Viscose isn’t listed on its own, but these regenerated cellulose fabrics are' },
  { words: ['bamboo'], name: 'Bamboo', near: ['modal', 'tencel'], why: 'Bamboo isn’t listed yet. These regenerated cellulose fabrics are' },
  { words: ['silk', 'mulberry silk', 'mulberry', 'tussar', 'tussah', 'muga', 'raw silk'], name: 'Mulberry and other silks', near: ['eri-silk', 'cupro', 'modal'], why: 'Eri is the only silk in the library. For a silky hand without silk, there’s also' },
  { words: ['wool', 'merino', 'cashmere', 'pashmina', 'flannel', 'tweed', 'fleece'], name: 'Wool', near: ['eri-silk', 'handloom-cotton'], why: 'No wool in the library yet. For warmth and texture, the nearest are' },
  { words: ['denim', 'canvas', 'corduroy'], name: 'Denim and canvas', near: ['hemp', 'linen', 'organic-cotton'], why: 'Not listed yet. For structured, hard-wearing cloth, the nearest are' },
  { words: ['chiffon', 'georgette', 'crepe', 'organza', 'tulle', 'voile'], name: 'Chiffon and georgette', near: ['cupro', 'modal', 'tencel'], why: 'Those aren’t listed as fabrics yet. For something light and fluid, the nearest are' },
  { words: ['satin'], name: 'Satin', near: ['modal', 'cupro'], why: 'Satin is a weave rather than a fibre. The library has sellers of modal satin and cupro satin' },
  { words: ['velvet', 'velour'], name: 'Velvet', near: ['eri-silk', 'cupro'], why: 'No velvet in the library yet. The nearest for a rich, soft surface are' },
  { words: ['jute', 'ramie', 'nettle', 'sisal'], name: 'Jute and other bast fibres', near: ['hemp', 'linen'], why: 'Not listed yet. The library’s bast fibres are' },
  { words: ['muslin', 'cambric', 'chanderi', 'maheshwari', 'kota', 'mangalgiri'], name: 'That weave', near: ['handloom-cotton', 'organic-cotton'], why: 'Not listed by that name. The nearest in the library are' },
  { words: ['leather', 'vegan leather', 'pinatex', 'piñatex', 'cork', 'mushroom leather'], name: 'Leather and leather alternatives', near: ['hemp', 'banana'], why: 'No leather-like materials in the library yet. For a sturdy plant fibre, the nearest are' },
]

function unknownFabric(q: string) {
  const text = norm(q)
  for (const u of NOT_IN_LIBRARY) {
    const w = u.words.find((x) => text.includes(` ${x} `))
    if (w) return { ...u, word: w }
  }
  return null
}

/* ─────────────────────────── the brief ─────────────────────────── */

/** A tag as the "I read" line shows it. */
const READ_LABEL: Record<string, string> = { light: 'light', fluid: 'flowy', soft: 'soft', smallqty: 'small amounts' }

function briefReading(b: Brief): Reading {
  const r = readSearch(b.parts.join(' . '))
  const tags: ReadTag[] = r.tags.filter((t) => t.id !== 'price')
  if (b.budget != null) {
    const max = b.budget
    tags.push({ id: 'price', label: `under ₹${max.toLocaleString('en-IN')}/m`, score: (m) => (fitsBudget(m, max) ? 1 : 0) })
  }
  return { ...r, tags }
}

const activeTags = (r: Reading, removed: Set<string>) => r.tags.filter((t) => isOn(t, removed))

/** Seasons first, then what they imply, then the rest. */
function readLabels(r: Reading, removed: Set<string>) {
  const on = activeTags(r, removed)
  const seasons = on.filter((t) => t.id.startsWith('c-'))
  const rest = on.filter((t) => !t.id.startsWith('c-'))
  const ordered = [...seasons, ...rest.filter((t) => t.via), ...rest.filter((t) => !t.via)]
  return [...r.named.map((m) => lower(m)), ...ordered.map((t) => READ_LABEL[t.id] ?? t.label)]
}

/** A fact from the data that backs a tag, for "why it fits". */
function fact(m: Material, t: ReadTag, budget: number | null): string | null {
  const b = m.lenses.basic
  switch (t.id) {
    case 'breathable':
      return b.breathability ? `${b.breathability.toLowerCase()} breathability` : null
    case 'light':
      return present(b.gsm) ? `${b.gsm} gsm` : null
    case 'fluid':
    case 'structured':
      return b.drape ? `${b.drape.toLowerCase()} drape` : null
    case 'soft':
    case 'silky':
    case 'warm':
      return b.handFeel?.length ? `feels ${list(b.handFeel.slice(0, 3))}` : null
    case 'india':
      return 'made in India'
    case 'affordable':
      return minPrice(m) != null ? `from ${inrText(minPrice(m)!)}/m` : null
    case 'price':
      return budget != null && minPrice(m) != null ? `from ${inrText(minPrice(m)!)}/m` : null
    case 'sustainable':
      return m.lenses.sustainability?.endOfLife ? m.lenses.sustainability.endOfLife.replace(/\s*\(.*?\)/g, '').toLowerCase() : null
    case 'smallqty':
    case 'qty':
      return smallest(m) ? `cut from ${smallest(m)}` : null
    case 'plant':
      return m.family.toLowerCase()
    case 'handwoven':
      return 'handwoven'
    case 'waste':
      return 'made from a by-product'
    case 'naturaldye':
      return 'takes natural dyes'
    default:
      if (t.id.startsWith('g-')) return `listed for ${t.label === 'dress' ? 'dresses' : `${t.label}s`}`
      return null
  }
}

/** What a material gives up against the brief, from the data. */
function compromiseOf(m: Material, t: ReadTag, budget: number | null): string {
  const b = m.lenses.basic
  switch (t.id) {
    case 'fluid':
      return `${(b.drape ?? 'firmer').toLowerCase()} drape rather than flowy`
    case 'structured':
      return `${(b.drape ?? 'softer').toLowerCase()} drape rather than structured`
    case 'light':
      return present(b.gsm) ? `heavier, at ${b.gsm} gsm` : 'its weight isn’t published'
    case 'breathable':
      return `breathability only ${(b.breathability ?? 'not rated').toLowerCase()}`
    case 'affordable':
      return `pricier, ${priceText(m)}`
    case 'price':
      return minPrice(m) == null ? 'no metre price published' : `over your ₹${budget?.toLocaleString('en-IN')} limit, from ${inrText(minPrice(m)!)}/m`
    case 'sustainable':
      return 'rated lower on sustainability in the library'
    case 'india':
      return `not made in India (${(m.lenses.practical.availableInIndia ?? '').toLowerCase()})`
    case 'smallqty':
      return 'harder to buy in small amounts'
    case 'soft':
    case 'silky':
    case 'warm':
      return `feels ${list((b.handFeel ?? []).slice(0, 3))}`
    default:
      if (t.id.startsWith('g-')) return `not usually used for ${t.label === 'dress' ? 'dresses' : `${t.label}s`}`
      return `less ${t.label}`
  }
}

function pickFor(m: Material, tags: ReadTag[], budget: number | null): FabricPick {
  const scored = tags
    .filter((t) => t.score)
    .map((t) => ({ t, s: t.score!(m) }))
    .sort((a, b) => b.s - a.s)
  const why = scored
    .filter((x) => x.s >= 0.5)
    .map((x) => fact(m, x.t, budget))
    .filter((x, i, all): x is string => !!x && all.indexOf(x) === i)
    .slice(0, 3)
  const garments = m.lenses.application?.garments
  // one fact alone reads thin: add what it's good for
  if (why.length === 1 && garments) why.push(`good for ${garments.toLowerCase().split(', ').slice(0, 2).join(' and ')}`)
  const weak = scored.filter((x) => x.s < 0.34).map((x) => compromiseOf(m, x.t, budget))
  return {
    id: m.id,
    why: why.length ? cap(why.join(', ')) : garments ? `Good for ${garments.toLowerCase()}` : m.leadLine,
    compromise: weak.length ? cap(weak.slice(0, 2).join('; ')) : undefined,
  }
}

function searchLink(b: Brief) {
  const q = [...b.parts.filter((p) => !/^(cheaper|cheap|make it|more|less)\b/i.test(p.trim())), b.budget ? `under ${b.budget}` : '']
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()
  return q ? `/discover?q=${encodeURIComponent(q)}` : null
}

const PICKS = 3

/** Runs the landing page's search on the brief and answers with up to three fabrics. */
function answerBrief(brief: Brief, ctx: LocalContext, how: 'new' | 'refined', change: string | null): LocalAnswer {
  const reading = briefReading(brief)
  const removed = new Set(brief.removed)
  const ranked = rank(reading, removed, ctx.priorities, ctx.mode).map((r) => r.material)
  const tags = activeTags(reading, removed)
  const budget = brief.budget
  const inBudget = budget != null ? ranked.filter((m) => fitsBudget(m, budget)) : ranked
  const over = budget != null && inBudget.length === 0
  // a strict limit: only over it when nothing fits, and then it says so
  const chosen = (over ? ranked.filter((m) => minPrice(m) != null).sort((a, b) => minPrice(a)! - minPrice(b)!) : inBudget).slice(0, PICKS)
  const picks = chosen.map((m) => pickFor(m, tags, budget))
  const c = new Cites()
  const cites = chosen.map((m) => c.lib(m, 'Properties')).join('')
  const read = readLabels(reading, removed)

  const lines: string[] = []
  if (!read.length) {
    lines.push(`I couldn’t pick out what you need from that, so here are the library’s best fabrics for your priorities [Material Data] ${cites}.`)
  } else if (how === 'refined') {
    lines.push(`Updated your brief${change ? `: ${change}` : ''}. Here ${chosen.length === 1 ? 'is the closest fabric' : `are the ${chosen.length} closest fabrics`} in the library [Material Data] ${cites}.`)
  } else {
    lines.push(`Here ${chosen.length === 1 ? 'is the fabric' : `are ${chosen.length} fabrics`} from the Fabrifind library that fit best [Material Data] ${cites}.`)
  }
  if (budget != null && !over)
    lines.push(
      `Your limit is strict: ${chosen.length === 1 ? 'it has' : 'each has'} at least one listing at or under ₹${budget.toLocaleString('en-IN')} a metre${ranked.length > inBudget.length ? `, and ${ranked.length - inBudget.length} other fabrics are left out for going over it` : ''}.`,
    )
  if (over)
    lines.push(
      `**Nothing in the library is at or under ₹${budget!.toLocaleString('en-IN')} a metre.** These are the cheapest that come closest, so the compromise is price.`,
    )
  const top = picks[0]
  if (top?.compromise && !over) lines.push(`**The compromise:** ${shortName(byId(top.id)!)} is the best overall match, but it’s ${top.compromise.charAt(0).toLowerCase()}${top.compromise.slice(1)}.`)
  if (budget != null || tags.some((t) => t.id === 'affordable'))
    lines.push(`Prices were last checked on ${dayText(dataChecked)}, so confirm with the seller before you order [To Verify].`)

  // next questions: what would move the brief on
  const has = (id: string) => tags.some((t) => t.id === id)
  const sugg: string[] = []
  if (!has('fluid') && !has('structured')) sugg.push('Make it flowy')
  if (budget == null) sugg.push('Under ₹400')
  else if (!over) sugg.push('Cheaper')
  if (chosen[0]) sugg.push(`How do I wash ${lower(chosen[0])}?`)
  if (chosen.length > 1) sugg.push('Compare these')

  return {
    text: lines.join('\n\n'),
    sources: c.list,
    extra: {
      read,
      fabrics: picks,
      more: { seeAll: searchLink(brief), compare: chosen.length > 1 },
      suggestions: sugg.slice(0, 3),
    },
    state: { brief, shown: chosen.map((m) => m.id) },
  }
}

/** Adds a follow-up to the brief: the newer of two opposite tags wins, and a new budget replaces the old one. */
function refine(brief: Brief, q: string, shown: string[] | undefined): { brief: Brief; change: string | null } {
  const words = plainWords(q)
  let budget = budgetIn(words)
  let change: string | null = null
  let text = words.replace(BUDGET_PHRASE, ' ').replace(/\b(make it|make them|please|something|i'?d (prefer|like)|rather|maybe|ideally|now|also|but|and|more)\b/g, ' ').trim()

  if (/\b(cheaper|less expensive|lower price|cheapest)\b/.test(words) && budget == null) {
    // cheaper than the priciest fabric shown last time
    const prices = (shown ?? []).map((id) => byId(id)).filter((m): m is Material => !!m).map((m) => minPrice(m)).filter((p): p is number => p != null)
    const cap = prices.length ? Math.max(...prices) - 1 : null
    budget = brief.budget != null && cap != null ? Math.min(brief.budget, cap) : (cap ?? brief.budget)
    text = text.replace(/\b(cheaper|less expensive|lower price|cheapest)\b/g, ' affordable ')
    change = budget != null ? `now under ₹${budget.toLocaleString('en-IN')} a metre, below the priciest of the last picks` : 'cheaper first'
  } else if (budget != null) change = `a strict limit of ₹${budget.toLocaleString('en-IN')} a metre`

  const before = briefReading(brief)
  const added = readSearch(text).tags
  const removed = new Set(brief.removed)
  for (const t of added) {
    removed.delete(t.id)
    const opp = OPPOSITES[t.id]
    if (opp && before.tags.some((x) => x.id === opp)) removed.add(opp)
  }
  if (!change && added.length) change = `now ${list(added.filter((t) => !t.via).map((t) => READ_LABEL[t.id] ?? t.label))}`
  const parts = text.replace(/\s+/g, ' ').trim() ? [...brief.parts, text.replace(/\s+/g, ' ').trim()] : brief.parts
  return { brief: { parts, budget: budget ?? brief.budget, removed: [...removed] }, change }
}

function newBrief(q: string): Brief {
  const words = plainWords(q)
  return { parts: [words.replace(BUDGET_PHRASE, ' ').replace(/\s+/g, ' ').trim()], budget: budgetIn(words), removed: [] }
}

/* ─────────────────────────── one fabric ─────────────────────────── */

const SUGGEST: Record<Topic, (n: string) => string> = {
  about: (n) => `Tell me about ${n}`,
  feel: (n) => `How does ${n} feel?`,
  weight: (n) => `What weight is ${n}?`,
  drape: (n) => `How does ${n} drape?`,
  breath: (n) => `Is ${n} breathable?`,
  uses: (n) => `What can I make with ${n}?`,
  care: (n) => `How do I wash ${n}?`,
  sewing: (n) => `Is ${n} easy to sew?`,
  price: (n) => `How much is ${n}?`,
  sellers: (n) => `Where can I buy ${n}?`,
  origin: (n) => `Where is ${n} made?`,
  sustain: (n) => `Is ${n} sustainable?`,
  certs: (n) => `Which certificates should I ask for with ${n}?`,
  alts: (n) => `Alternatives to ${n}?`,
}
const NEXT: Record<Topic, Topic[]> = {
  about: ['sustain', 'care', 'sellers'],
  feel: ['drape', 'uses', 'sellers'],
  weight: ['drape', 'uses', 'sellers'],
  drape: ['uses', 'sewing', 'sellers'],
  breath: ['weight', 'care', 'sellers'],
  uses: ['sewing', 'care', 'sellers'],
  care: ['sewing', 'sustain', 'sellers'],
  sewing: ['care', 'uses', 'alts'],
  price: ['sellers', 'alts', 'care'],
  sellers: ['price', 'care', 'alts'],
  origin: ['sustain', 'certs', 'sellers'],
  sustain: ['certs', 'care', 'alts'],
  certs: ['sustain', 'sellers', 'origin'],
  alts: ['about', 'price', 'sellers'],
}

/** Tips that follow from a known issue in the data. */
const ISSUE_TIPS: [RegExp, string][] = [
  [/seam slippage/i, 'for seam slippage, use wider seam allowances and enclosed seams such as French seams'],
  [/fray/i, 'finish raw edges soon after cutting, as it frays'],
  [/shrink/i, 'pre-wash the fabric before you cut, as it can shrink'],
  [/creas/i, 'it creases, so press with steam as you sew'],
  [/fibrillation/i, 'wash it gently, as hard washing can leave a peach-skin surface'],
  [/bleed/i, 'wash it alone at first, as natural dyes can bleed'],
  [/pilling/i, 'expect some pilling on lower grades where it rubs'],
  [/uneven weave|irregular/i, 'lay pattern pieces carefully, as the weave can be uneven'],
]

function materialAnswer(m: Material, topic: Topic | null, state: LocalState, q: string): LocalAnswer {
  const c = new Cites()
  const b = m.lenses.basic
  const p = m.lenses.practical
  const app = m.lenses.application
  const sus = m.lenses.sustainability
  const issues = m.lenses.experiment?.commonIssues
  const n = lower(m)
  const N = shortName(m)
  const lines: string[] = []
  let card = false
  let alts: string[] = []
  let compareIds: string[] | undefined

  const t: Topic = topic ?? (state.brief ? 'about' : 'about')

  switch (t) {
    case 'feel': {
      lines.push(`${m.leadLine}`)
      if (b.handFeel?.length) lines.push(`- **Hand-feel:** ${list(b.handFeel)} [Material Data] ${c.lib(m, 'Properties')}`)
      if (b.drape) lines.push(`- **Drape:** ${b.drape.toLowerCase()} [Material Data] ${c.lib(m, 'Properties')}`)
      if (present(b.gsm)) lines.push(`- **Weight:** ${b.gsm} gsm [Material Data] ${c.lib(m, 'Properties')}`)
      const toCheck = m.evidence.find((e) => e.status === 'To check' && /drape|hand/i.test(e.claim))
      if (toCheck) lines.push(`The drape and hand-feel are still marked “to check” in the library, so feel a swatch before you commit [To Verify].`)
      break
    }
    case 'weight': {
      lines.push(
        present(b.gsm)
          ? `${N} in the library runs **${b.gsm} gsm** [Material Data] ${c.lib(m, 'Properties')}.`
          : `The library doesn’t have a published GSM for ${n} yet [To Verify].`,
      )
      const withGsm = m.sourcing.filter((s) => present(s.gsm) && /\d/.test(s.gsm))
      withGsm.slice(0, 4).forEach((s) => lines.push(`- **${sellerName(s.seller)}:** ${s.gsm} gsm${present(s.width) ? `, ${s.width} wide` : ''} [Material Data] ${c.seller(m, s)}`))
      lines.push(`GSM is grams per square metre: lower is lighter. Under about 100 gsm feels light, 100–170 suits shirts and dresses, and heavier suits trousers and jackets [Textile Basics].`)
      break
    }
    case 'drape': {
      lines.push(`${N} has a **${(b.drape ?? 'not yet rated').toLowerCase()}** drape [Material Data] ${c.lib(m, 'Properties')}. ${m.leadLine}`)
      if (app?.garments) lines.push(`- **Works for:** ${app.garments.toLowerCase()} [Material Data] ${c.lib(m, 'Garments & techniques')}`)
      if (present(app?.avoid)) lines.push(`- **Avoid:** ${app!.avoid!.toLowerCase()} [Material Data] ${c.lib(m, 'Garments & techniques')}`)
      break
    }
    case 'breath': {
      lines.push(`${N}’s breathability is rated **${(b.breathability ?? 'not yet rated').toLowerCase()}** in the library [Material Data] ${c.lib(m, 'Properties')}.`)
      if (present(b.gsm)) lines.push(`- **Weight:** ${b.gsm} gsm; lighter weights feel cooler [Material Data] ${c.lib(m, 'Properties')}`)
      if (b.handFeel?.length) lines.push(`- **Hand-feel:** ${list(b.handFeel)} [Material Data] ${c.lib(m, 'Properties')}`)
      lines.push(`The library has no humidity or wear-test data, so wear-test a sample on a warm day [To Verify].`)
      break
    }
    case 'uses': {
      lines.push(`${N} suits ${app?.garments ? app.garments.toLowerCase() : 'garments the library hasn’t listed yet'} [Material Data] ${c.lib(m, 'Garments & techniques')}.`)
      if (app?.techniques) lines.push(`- **Techniques:** ${app.techniques.toLowerCase()} [Material Data] ${c.lib(m, 'Garments & techniques')}`)
      if (present(app?.avoid)) lines.push(`- **Avoid:** ${app!.avoid!.toLowerCase()} [Material Data] ${c.lib(m, 'Garments & techniques')}`)
      if (b.drape) lines.push(`- **Why:** its drape is ${b.drape.toLowerCase()}, at ${b.gsm ?? 'an unpublished'} gsm [Material Data] ${c.lib(m, 'Properties')}`)
      break
    }
    case 'care': {
      lines.push(b.care ? `**${b.care}** [Material Data] ${c.lib(m, 'Properties')}` : `The library doesn’t list care for ${n} yet [To Verify].`)
      if (issues) lines.push(`- **Watch for:** ${issues.charAt(0).toLowerCase()}${issues.slice(1)} [Material Data] ${c.lib(m, 'Working with it')}`)
      lines.push(`- **Before you cut:** wash a sample the way you’ll wash the garment, and measure it before and after [Textile Basics]`)
      break
    }
    case 'sewing': {
      lines.push(`${N} is ${(b.drape ?? '').toLowerCase() || 'a fabric'} at ${b.gsm ?? 'an unpublished'} gsm, so it suits ${app?.techniques ? app.techniques.toLowerCase() : 'most methods'} [Material Data] ${c.lib(m, 'Garments & techniques')}.`)
      if (issues) lines.push(`- **Known issues:** ${issues.charAt(0).toLowerCase()}${issues.slice(1)} [Material Data] ${c.lib(m, 'Working with it')}`)
      const tips = ISSUE_TIPS.filter(([re]) => re.test(issues ?? '')).map(([, tip]) => tip)
      if (tips.length) lines.push(`- **Tips:** ${list(tips.slice(0, 3))} [Textile Basics]`)
      if (present(app?.avoid)) lines.push(`- **Avoid:** ${app!.avoid!.toLowerCase()} [Material Data] ${c.lib(m, 'Garments & techniques')}`)
      break
    }
    case 'price': {
      const qty = q.toLowerCase().match(/(\d+(?:\.\d+)?)\s*(?:m|mtrs?|metres?|meters?)\b/)
      lines.push(`${N} is **${priceText(m)}** across the listings in the library [Material Data] ${c.lib(m, 'Price & availability')}.`)
      metreListings(m)
        .slice(0, 4)
        .forEach((s) => {
          const total = qty && s.priceINRPerMetre != null ? `, so ${inrText(s.priceINRPerMetre * Number(qty[1]))} for ${qty[1]} m before delivery` : ''
          lines.push(`- **${sellerName(s.seller)}:** ${listingLine(s)}${total} [Material Data] ${c.seller(m, s)}`)
        })
      if (state.brief?.budget != null) {
        const ok = fitsBudget(m, state.brief.budget)
        lines.push(ok ? `That fits your ₹${state.brief.budget.toLocaleString('en-IN')} limit on at least one listing.` : `**That’s over your ₹${state.brief.budget.toLocaleString('en-IN')} limit.**`)
      }
      lines.push(`Prices were last checked on ${dayText(dataChecked)}, so confirm with the seller before you order [To Verify].`)
      card = true
      break
    }
    case 'sellers': {
      const sellers = m.sourcing
      lines.push(`${sellers.length} ${sellers.length === 1 ? 'seller' : 'sellers'} in the Fabrifind library ${sellers.length === 1 ? 'lists' : 'list'} ${n}${p.smallestBuy ? `; the smallest buy is ${p.smallestBuy}` : ''}.`)
      sellers.slice(0, 4).forEach((s) =>
        lines.push(`- **${sellerName(s.seller)}${s.where && !/^online$/i.test(s.where) ? ` (${s.where})` : ' (online)'}:** ${sellsPieces(s) ? `${s.product.toLowerCase()}, ${s.smallestCut?.toLowerCase()}` : listingLine(s)} [Material Data] ${c.seller(m, s)}`),
      )
      lines.push(`Stock isn’t shown in the listings, so check with the seller [To Verify]. Add a sample below to feel it first.`)
      card = true
      break
    }
    case 'origin': {
      lines.push(p.whereMade ? `${p.whereMade} [Material Data] ${c.lib(m, 'Where it’s made')}` : `The library doesn’t say where ${n} is made yet [To Verify].`)
      if (p.availableInIndia) lines.push(`- **In India:** ${p.availableInIndia.toLowerCase()} [Material Data] ${c.lib(m, 'Price & availability')}`)
      if (p.leadTime) lines.push(`- **Lead time:** ${p.leadTime} [Material Data] ${c.lib(m, 'Price & availability')}`)
      break
    }
    case 'sustain':
    case 'certs': {
      if (t === 'sustain') {
        lines.push(`It depends on how it’s grown and finished, so here’s what the library has rather than a yes or no.`)
        if (sus?.process) lines.push(`- **How it’s made:** ${sus.process} [Material Data] ${c.lib(m, 'Sustainability')}`)
        if (sus?.endOfLife) lines.push(`- **End of life:** ${sus.endOfLife.toLowerCase()} [Material Data] ${c.lib(m, 'Sustainability')}`)
        m.evidence
          .filter((e) => !/drape|hand-feel|hand feel/i.test(e.claim))
          .slice(0, 3)
          .forEach((e) => lines.push(`- ${e.claim} ${evidenceLabel(e)} ${c.evidence(m, e)}`))
      }
      lines.push(
        sus?.certificationsToAskFor
          ? `- **Certificates to ask for:** ${sus.certificationsToAskFor} [Material Data] ${c.lib(m, 'Sustainability')}`
          : `- The library doesn’t list certificates for ${n} yet [To Verify]`,
      )
      lines.push(`Fabrifind doesn’t check sellers’ certificates, so ask for the certificate number and verify it yourself [To Verify].`)
      break
    }
    case 'alts': {
      const found = alternativesFor(m).map((a) => a.material)
      alts = (found.length
        ? found
        : materials.filter((x) => x.id !== m.id && Math.abs(x.sliderScoresDraft.fluidDrape - m.sliderScoresDraft.fluidDrape) <= 1)
      )
        .slice(0, 3)
        .map((x) => x.id)
      if (alts.length) {
        lines.push(`These have a similar drape to ${n} and are easier on price, small amounts or sourcing in India [Material Data]:`)
        alts.forEach((id) => {
          const x = byId(id)!
          lines.push(`- **${shortName(x)}:** ${(x.lenses.basic.drape ?? '').toLowerCase()} drape, ${priceText(x)} ${c.lib(x, 'Properties')}`)
        })
        compareIds = [m.id, ...alts]
      } else lines.push(`The library has nothing close enough to ${n} to suggest as an alternative yet.`)
      break
    }
    case 'about':
    default: {
      if (state.brief) {
        // how this one fits the brief so far
        const reading = briefReading(state.brief)
        const tags = activeTags(reading, new Set(state.brief.removed))
        const pick = pickFor(m, tags, state.brief.budget)
        lines.push(`For your brief (${readLabels(reading, new Set(state.brief.removed)).join(', ')}):`)
        lines.push(`- **Fits:** ${pick.why.charAt(0).toLowerCase()}${pick.why.slice(1)} [Material Data] ${c.lib(m, 'Properties')}`)
        if (pick.compromise) lines.push(`- **Compromise:** ${pick.compromise.charAt(0).toLowerCase()}${pick.compromise.slice(1)} [Material Data] ${c.lib(m, 'Properties')}`)
      } else lines.push(`${m.leadLine}`)
      lines.push(
        `- **Feel and drape:** ${list(b.handFeel ?? []) || 'feel not yet described'}; ${(b.drape ?? 'not rated').toLowerCase()} drape; ${present(b.gsm) ? `${b.gsm} gsm` : 'weight not published'} [Material Data] ${c.lib(m, 'Properties')}`,
      )
      if (app?.garments) lines.push(`- **Good for:** ${app.garments.toLowerCase()}${present(app.avoid) ? `; avoid ${app.avoid!.toLowerCase()}` : ''} [Material Data] ${c.lib(m, 'Garments & techniques')}`)
      lines.push(`- **Price:** ${priceText(m)}${p.smallestBuy ? `, smallest buy ${p.smallestBuy}` : ''} [Material Data] ${c.lib(m, 'Price & availability')}`)
      if (issues) lines.push(`- **Trade-offs:** ${issues.charAt(0).toLowerCase()}${issues.slice(1)} [Material Data] ${c.lib(m, 'Working with it')}`)
      card = true
    }
  }

  const nextTopics = NEXT[t].filter((x) => x !== t)
  const suggestions = nextTopics.slice(0, 3).map((x) => SUGGEST[x](n))
  const brief = state.brief
  const fabrics = alts.length
    ? alts.map((id) => (brief ? pickFor(byId(id)!, activeTags(briefReading(brief), new Set(brief.removed)), brief.budget) : plainPick(byId(id)!)))
    : card
      ? [brief ? pickFor(m, activeTags(briefReading(brief), new Set(brief.removed)), brief.budget) : plainPick(m)]
      : undefined

  return {
    text: lines.join('\n'),
    sources: c.list,
    extra: { fabrics, compareIds, suggestions },
    state: { ...state, focus: m.id, shown: alts.length ? alts : state.shown },
  }
}

const plainPick = (m: Material): FabricPick => ({
  id: m.id,
  why: cap([m.lenses.basic.breathability ? `${m.lenses.basic.breathability.toLowerCase()} breathability` : null, m.lenses.basic.drape ? `${m.lenses.basic.drape.toLowerCase()} drape` : null, present(m.lenses.basic.gsm) ? `${m.lenses.basic.gsm} gsm` : null].filter(Boolean).join(', ')),
})

/* ─────────────────────────── other answers ─────────────────────────── */

function compareAnswer(ms: Material[], state: LocalState): LocalAnswer {
  const c = new Cites()
  const row = (label: string, f: (m: Material) => string) =>
    `- **${label}:** ${ms.map((m) => `${shortName(m)} ${f(m)}`).join(' · ')}`
  const cites = ms.map((m) => c.lib(m, 'Properties')).join('')
  const lines = [
    `Side by side, from the Fabrifind library [Material Data] ${cites}:`,
    row('Price', (m) => priceText(m).replace(' / m', '/m')),
    row('Weight', (m) => (present(m.lenses.basic.gsm) ? `${m.lenses.basic.gsm} gsm` : 'not published')),
    row('Drape', (m) => (m.lenses.basic.drape ?? 'not rated').toLowerCase()),
    row('Breathability', (m) => (m.lenses.basic.breathability ?? 'not rated').toLowerCase()),
    row('Feel', (m) => list((m.lenses.basic.handFeel ?? []).slice(0, 2))),
    row('Smallest buy', (m) => smallest(m) ?? 'not published'),
    row('Care', (m) => (m.lenses.basic.care ?? 'not listed').toLowerCase()),
  ]
  const cheapest = [...ms].filter((m) => minPrice(m) != null).sort((a, b) => minPrice(a)! - minPrice(b)!)[0]
  // only said when one clearly drapes more than the rest
  const byFluid = [...ms].sort((a, b) => b.sliderScoresDraft.fluidDrape - a.sliderScoresDraft.fluidDrape)
  const fluid = byFluid[0].sliderScoresDraft.fluidDrape > byFluid[1].sliderScoresDraft.fluidDrape ? byFluid[0] : null
  if (cheapest)
    lines.push(
      `${shortName(cheapest)} starts cheapest per metre${fluid ? (fluid.id === cheapest.id ? ', and it’s also the most fluid' : `, and ${shortName(fluid)} drapes most fluidly`) : ''} [Material Data].`,
    )
  return {
    text: lines.join('\n'),
    sources: c.list,
    extra: {
      compareIds: ms.map((m) => m.id),
      suggestions: [`How do I wash ${lower(ms[0])}?`, `Is ${lower(ms[1] ?? ms[0])} sustainable?`, `Where can I buy ${lower(ms[0])}?`],
    },
    state: { ...state, shown: ms.map((m) => m.id) },
  }
}

function glossaryAnswer(term: Term, state: LocalState): LocalAnswer {
  const rel = (term.related ?? []).map(termById).filter((x): x is Term => !!x)
  const askName = (r: Term) => {
    const name = r.term.replace(/\s*\(.*?\)/g, '')
    if (/^[A-Z]{2,}/.test(name)) return name
    if (/ and /.test(name) && r.id !== 'warp-weft') return r.words[0]
    return name.toLowerCase()
  }
  const sugg = rel.slice(0, 2).map((r) => `What does ${askName(r)} mean?`)
  if (state.focus) sugg.push(`How do I wash ${lower(byId(state.focus)!)}?`)
  else if (!state.brief) sugg.push('I’m designing a summer collection')
  return {
    text: `**${term.term}** [Textile Basics]\n\n${term.text}`,
    sources: [],
    extra: { suggestions: sugg.slice(0, 3) },
    state,
  }
}

function trackAnswer(state: LocalState, ctx: LocalContext, q: string): LocalAnswer {
  const c = new Cites()
  const lines: string[] = []
  if (ctx.sampleCount === 0) {
    lines.push('You haven’t requested any samples yet. Add a fabric’s sample to your bag, then request it from the sample bag, and its progress will show here.')
  } else {
    lines.push(
      `Here’s where your ${ctx.sampleCount === 1 ? 'sample is' : 'samples are'}. Expected days are estimates from when you requested ${ctx.sampleCount === 1 ? 'it' : 'them'}, not live courier updates.`,
    )
  }
  const m = state.focus ? byId(state.focus) : null
  if (m && /fabric|order|bulk|full/i.test(q) && m.lenses.practical.leadTime)
    lines.push(`For a full order of ${lower(m)}, the library lists a lead time of ${m.lenses.practical.leadTime} [Material Data] ${c.lib(m, 'Price & availability')}. Confirm it with the seller [To Verify].`)
  return {
    text: lines.join('\n\n'),
    sources: c.list,
    extra: {
      track: ctx.sampleCount > 0,
      suggestions: ctx.sampleCount > 0 ? ['What should I check when my sample arrives?', 'What does GSM mean?'] : ['I’m designing a summer collection', 'What does GSM mean?'],
    },
    state,
  }
}

function checkSampleAnswer(state: LocalState): LocalAnswer {
  const m = state.focus ? byId(state.focus) : null
  const c = new Cites()
  const lines = [
    'When a sample arrives, a few quick tests tell you most of what you need [Textile Basics]:',
    '- **Hang it:** pin it by one corner and watch how it falls; then scrunch it and see how it creases',
    '- **Hold it to the light:** check how see-through it is for the garment you have in mind',
    '- **Wash it:** measure a 20 cm square, wash it the way you’ll wash the garment, and measure again for shrinkage',
    '- **Rub a white cloth on it:** colour coming off means the dye may bleed',
    '- **Note it:** add a swatch note in My Projects so you can compare later',
  ]
  if (m?.lenses.experiment?.commonIssues) lines.push(`For ${lower(m)}, also look for: ${m.lenses.experiment.commonIssues.toLowerCase()} [Material Data] ${c.lib(m, 'Working with it')}`)
  return { text: lines.join('\n'), sources: c.list, extra: { suggestions: ['What does colourfastness mean?', 'Where is my sample?'] }, state }
}

function notInLibrary(u: NonNullable<ReturnType<typeof unknownFabric>>, state: LocalState): LocalAnswer {
  const c = new Cites()
  const near = u.near.map((id) => byId(id)).filter((m): m is Material => !!m)
  const cotton = u.word === 'cotton'
  const lines = [
    cotton
      ? `${u.why}: ${list(near.map((m) => `**${lower(m)}**`))} [Material Data] ${near.map((m) => c.lib(m, 'Properties')).join('')}.`
      : `**${cap(u.word)} isn’t in the Fabrifind library yet.** ${u.why} ${list(near.map((m) => `**${lower(m)}**`))} [Material Data] ${near.map((m) => c.lib(m, 'Properties')).join('')}.`,
  ]
  if (!cotton) lines.push('The community and mentors may know good sources for it.')
  return {
    text: lines.join('\n\n'),
    sources: c.list,
    extra: {
      fabrics: near.map(plainPick),
      help: !cotton,
      suggestions: [`What about ${lower(near[0])}?`, near[1] ? `Compare ${lower(near[0])} and ${lower(near[1])}` : 'What does drape mean?'],
    },
    state: { ...state, shown: near.map((m) => m.id) },
  }
}

const STARTERS = ['I’m designing a summer collection', 'What does GSM mean?', 'Where is my sample?']

function noAnswer(state: LocalState): LocalAnswer {
  return {
    text: 'I don’t have an answer for that in the Fabrifind library, and I’d rather not guess. Mentors and the community can help with questions the library doesn’t cover.',
    sources: [],
    extra: { help: true, suggestions: state.focus ? [SUGGEST.about(lower(byId(state.focus)!)), SUGGEST.sellers(lower(byId(state.focus)!))] : STARTERS },
    state,
  }
}

/* ─────────────────────────── the answer ─────────────────────────── */

export const LOCAL_STARTERS = STARTERS

export function answerLocally(question: string, state: LocalState, ctx: LocalContext): LocalAnswer {
  const q = question.trim()
  const low = norm(q)

  // more about a fabric being described from memory, or an answer to its question ("Cool")
  const more = describeFollowUp(q, state)
  if (more) return more

  if (GREETING.test(q))
    return {
      text: 'Hello! Tell me what you’re designing and I’ll find fabrics for it, or ask about any fabric in the library.',
      sources: [],
      extra: { suggestions: STARTERS },
      state,
    }
  if (THANKS.test(q))
    return { text: 'You’re welcome. Ask me anything else about fabrics or your samples.', sources: [], extra: { suggestions: state.brief ? ['Compare these', 'Cheaper'] : STARTERS }, state }

  if (TRACK.test(low)) return trackAnswer(state, ctx, q)
  if (CHECK_SAMPLE.test(low)) return checkSampleAnswer(state)

  if (isDescription(q) && (!state.brief || MEMORY.test(cleanDescription(q)))) return describeAnswer(q, state)
  // anything else moves on from the description
  if (state.describe) state = { ...state, describe: undefined }

  const reading = readSearch(plainWords(q))
  const named = reading.named
  const term = findTerm(q)
  const topic = topicOf(low)

  // "what does GSM mean?": a textile term, not a fabric
  if (term && /\b(mean|means|meaning|stand for|stands for|define|definition)\b/.test(low)) return glossaryAnswer(term, state)
  if (term && !named.length && (DEFINE.test(low) || norm(q).trim().split(' ').length <= 3) && !(state.focus && PRONOUN.test(low)))
    return glossaryAnswer(term, state)

  // comparisons: two fabrics named, or "compare these"
  if (COMPARE.test(low) || (named.length >= 2 && /\bor\b/.test(low))) {
    const ids =
      named.length >= 2
        ? named.map((m) => m.id)
        : /\b(these|them|those|all|the three|the 3)\b/.test(low) && state.shown?.length
          ? state.shown
          : named.length === 1 && state.focus && state.focus !== named[0].id
            ? [state.focus, named[0].id]
            : named.length === 1 && state.shown?.length
              ? [...new Set([named[0].id, ...state.shown])].slice(0, 3)
              : state.shown ?? []
    const ms = ids.map((id) => byId(id)).filter((m): m is Material => !!m).slice(0, 3)
    if (ms.length >= 2) return compareAnswer(ms, { ...state, focus: ms[0].id })
  }

  const unknown = unknownFabric(q)
  if (unknown && !named.length) return notInLibrary(unknown, state)

  // a fabric by name
  if (named.length) return materialAnswer(named[0], topic, state, q)

  // a new brief while talking about one fabric: "I'm designing a winter jacket"
  const usableTags = reading.tags.filter((t) => !t.noMatch)
  if (DESIGN.test(low) && usableTags.length && !REFINE.test(low.trim())) return answerBrief(newBrief(q), ctx, 'new', null)

  // a follow-up that changes the brief: "make it flowy", "under 400", "cheaper"
  const hasBudget = budgetIn(q) != null
  const usable = reading.tags.filter((t) => !t.noMatch)
  const refining = hasBudget || REFINE.test(low.trim()) || /\b(cheaper|cheapest|less expensive)\b/.test(low) || (usable.length > 0 && low.trim().split(' ').length <= 3)
  if (state.brief && refining && !(topic && PRONOUN.test(low) && !/^\s*make (it|them)\b/.test(low))) {
    const { brief, change } = refine(state.brief, q, state.shown)
    return answerBrief(brief, ctx, 'refined', change)
  }

  // a question about the fabric we're talking about: "is it sustainable?"
  if (state.focus && topic && (PRONOUN.test(low) || !usable.length || low.trim().split(' ').length <= 6)) {
    const m = byId(state.focus)
    if (m) return materialAnswer(m, topic, state, q)
  }

  // a new brief: "I'm designing a summer collection"
  if (usable.length || DESIGN.test(low) || (hasBudget && !state.brief)) {
    const brief = newBrief(q)
    if (usable.length || brief.budget != null) return answerBrief(brief, ctx, 'new', null)
  }

  // "how do I wash it?" with several fabrics on screen: which one?
  if (topic && state.shown?.length) {
    const names = state.shown.map((id) => byId(id)).filter((m): m is Material => !!m)
    return {
      text: `Which fabric do you mean? I can answer for any of ${list(names.map((m) => `**${lower(m)}**`))}.`,
      sources: [],
      extra: { suggestions: names.slice(0, 3).map((m) => SUGGEST[topic](lower(m))) },
      state,
    }
  }

  if (term) return glossaryAnswer(term, state)

  // a brief without words we know ("a capsule for my jury"): the best fabrics for your priorities
  if (DESIGN.test(low)) return answerBrief(newBrief(q), ctx, 'new', null)

  return noAnswer(state)
}
