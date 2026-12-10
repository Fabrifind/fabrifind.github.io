// Fabrifind's pick on the Compare sheet: which of the compared materials fits best,
// and why, from the material data, the person's priorities and what they're making.
// No AI and no "green score": every sentence is a template filled with a real value
// from the table, and a missing value means that sentence is skipped.
// Everything to tune (weights, wording) is in this file.

import { breathabilityScore, type Material } from '../data/materials'
import { MODES, bulkScore, shortLabel, type Mode } from '../config/modes'
import { PRIORITY_WEIGHT, priorityScore, readSearch, type Priorities } from '../ranking'
import { smallestShort } from '../material/profile'
import { garmentById, garmentsFor, type GarmentDef, type GarmentTag } from '../tryon/garments'
import { currentGarmentWords } from '../projects/store'
import { verdict } from '../tryon/verdict'
import { lastSearch } from '../discover/lastSearch'

/* ─────────────────────────── weights ─────────────────────────── */

/** Added when the garment is in the material's "garments" list (try-on verdict "good"). */
const GARMENT_BONUS = 1
/** Taken off when the material's "avoid" rules out the garment (try-on verdict "careful"). */
const GARMENT_PENALTY = 1
/** Each feel word from the search (breathable, fluid…) scores 0–1 using ranking.ts's own tag, times this. */
const FEEL_WEIGHT = 0.5
/** Feel words the pick listens to (tag ids from ranking.ts). */
const FEEL_TAGS = ['breathable', 'light', 'fluid', 'structured', 'soft']
/** Feel words, by tag id, as they read in a sentence. */
const FEEL_WORD: Record<string, string> = {
  breathable: 'breathable',
  light: 'light',
  fluid: 'fluid',
  structured: 'structured',
  soft: 'soft',
}
/** Totals closer than this count as a close call ("…is almost as good"). */
const CLOSE_CALL = 0.15
/** How many reasons to list, and the fewest before plain facts top them up. */
const MAX_REASONS = 3
const MIN_REASONS = 2
/** A row has to matter at least this much to be given as a reason. */
const REASON_WEIGHT = 0.5
/** …and this much to be given as a plain fact when the pick isn't the best on it. */
const FACT_WEIGHT = 1

/* ─────────────────────────── what they're making ─────────────────────────── */

export type Making = {
  /** the words the pick read, shown in "based on" */
  text: string | null
  garment: GarmentDef | null
  /** feel tag ids found in the text (typed, or switched on by a season word) */
  feels: string[]
  /** words for the one-liner: feel words as typed plus season words ("breathable summer") */
  words: string[]
  /** "under ₹400" style budget from the search */
  budget: boolean
  /** the current chapter's garments when it has several: shown as chips to choose from */
  options: GarmentDef[]
}

/**
 * The current My Projects chapter's garments (from each material's "used for" and
 * each saved look), one per garment. Current = last opened on My Projects this
 * session, else the chapter last saved to.
 */
export function projectGarments(): GarmentDef[] {
  const { usedFor, lookGarments } = currentGarmentWords()
  const found = [
    ...usedFor.map((w) => garmentFromText(w)),
    ...lookGarments.map((id) => garmentById(id) ?? null),
  ].filter((g): g is GarmentDef => !!g && g.id !== 'base')
  return found.filter((g, i) => found.findIndex((x) => x.id === g.id) === i)
}

const norm = (s: string) => ` ${s.toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, ' ').replace(/\s+/g, ' ')} `
const says = (text: string, w: string) => new RegExp(`\\s${w.replace(/[-]/g, '\\-')}(e?s)?\\s`).test(text)

/**
 * The garment named in a search, matched with the try-on garment words.
 * A word shared by several garments ("dress", "top") gives a plain garment that
 * keeps only the tags they share, so no single cut's rules are assumed.
 */
export function garmentFromText(q: string): GarmentDef | null {
  const text = norm(q)
  let bestLen = 0
  let hits: { g: GarmentDef; word: string }[] = []
  for (const g of garmentsFor('woman')) {
    for (const w of g.match) {
      if (!says(text, w)) continue
      if (w.length > bestLen) {
        bestLen = w.length
        hits = [{ g, word: w }]
      } else if (w.length === bestLen && !hits.some((h) => h.g === g)) hits.push({ g, word: w })
    }
  }
  // a word that also belongs to a more specific garment in the text ("slip dress") already won on length
  hits = hits.filter((h) => !(h.g.unless ?? []).some((u) => says(text, u)))
  if (!hits.length) return null
  if (hits.length === 1) return hits[0].g
  const word = hits[0].word
  const tags = hits.map((h) => h.g.tags).reduce((a, b) => a.filter((t) => b.includes(t))) as GarmentTag[]
  return { ...hits[0].g, id: `any-${word}`, name: word.charAt(0).toUpperCase() + word.slice(1), tags, match: [word], unless: [] }
}

/**
 * What the pick is for. A chapter with one garment uses it. With several it doesn't
 * guess: the last search on Results (or priorities alone) until the person taps one
 * of the chapter's garments (`chosen`, a garment id from `options`).
 */
export function readMaking(chosen: string | null = null): Making {
  const options = projectGarments()
  const project = options.length === 1 ? options[0] : (options.find((g) => g.id === chosen) ?? null)
  const q = lastSearch()
  const reading = q ? readSearch(q) : null
  const feels = reading ? reading.tags.filter((t) => FEEL_TAGS.includes(t.id) && t.score).map((t) => t.id) : []
  const words = reading
    ? reading.tags
        .filter((t) => (FEEL_TAGS.includes(t.id) && !t.via) || t.id.startsWith('c-'))
        .map((t) => (t.id.startsWith('c-') ? t.label : FEEL_WORD[t.id]))
        .filter(Boolean)
    : []
  return {
    text: project ? project.name.toLowerCase() : q,
    garment: project ?? (q ? garmentFromText(q) : null),
    feels,
    words,
    budget: !!reading?.tags.some((t) => t.id === 'price'),
    options: options.length > 1 ? options : [],
  }
}

/* ─────────────────────────── the rows the pick can talk about ─────────────────────────── */

const lower = (s: string) => s.trim().replace(/^./, (c) => c.toLowerCase())
const inr = (n: number) => n.toLocaleString('en-IN')
const metres = (t: string | null | undefined) => {
  const hit = t?.match(/(\d+(?:\.\d+)?)\s*m\b/i)
  return hit ? Number(hit[1]) : null
}
const backed = (m: Material) => m.evidence.filter((e) => e.status === 'Verified' || e.status === 'Research-based').length

type Ctx = { garment: GarmentDef | null; mode: Mode; n: number }

/** One comparable fact. `value` is higher-is-better; null means the data doesn't say, so it's never claimed. */
type Row = {
  key: string
  value: (m: Material, c: Ctx) => number | null
  /** how much this row matters to this person (0 = not a reason) */
  weight: (p: Priorities, k: Making, c: Ctx) => number
  /** the pick is the best of the compared materials on this row */
  best: (m: Material, c: Ctx) => string | null
  /** the pick is the weakest; `o` is the best one */
  worst: (m: Material, o: Material, c: Ctx) => string | null
  /** the value said plainly, no comparison ("From ₹350 / m"); used to top up the reasons */
  plain?: (m: Material, c: Ctx) => string | null
  /** "Tencel <for a fluid drape>" */
  instead: (m: Material, c: Ctx) => string | null
  /** "…is almost as good <if price matters more>" */
  ifMore: string | ((c: Ctx) => string)
}

const breath = (m: Material) => m.lenses.basic.breathability?.trim()
const priceMin = (m: Material) => m.lenses.practical.priceINRPerMetre?.min ?? null
const stiff = (m: Material) => m.drapeSketch?.stiffness ?? null
const drapeWord = (m: Material) => (m.lenses.basic.drape ? lower(m.lenses.basic.drape) : null)
/** The smallest buy for a sentence: "1 m" (not "swatch / 1 m"), or the words when there's no quantity. */
const smallText = (m: Material) => {
  const q = metres(m.lenses.practical.smallestBuy)
  return q != null ? `${q} m` : smallestShort(m)
}
const moq = (m: Material) => shortLabel(m.lenses.practical.bulkMOQ).replace(/^bulk\s*/i, '')
const wantsFluid = (p: Priorities, k: Making, c: Ctx) =>
  p.drape < -8 || k.feels.includes('fluid') || !!c.garment?.tags.includes('fluid')
const wantsStructure = (p: Priorities, k: Making, c: Ctx) =>
  p.drape > 8 || k.feels.includes('structured') || !!c.garment?.tags.some((t) => t === 'structured' || t === 'tailored')

const ROWS: Row[] = [
  {
    key: 'garment',
    value: (m, c) => {
      if (!c.garment) return null
      const v = verdict(c.garment, m).kind
      return v === 'good' ? 1 : v === 'careful' ? -1 : 0
    },
    weight: (_p, _k, c) => (c.garment ? 3 : 0),
    best: (m, c) =>
      c.garment && verdict(c.garment, m).kind === 'good'
        ? `Suits a ${c.garment.name.toLowerCase()}: listed for ${lower(m.lenses.application?.garments ?? '')}`
        : null,
    worst: (m, _o, c) =>
      c.garment && verdict(c.garment, m).kind === 'careful'
        ? `Careful for a ${c.garment.name.toLowerCase()}: best avoided for ${lower(m.lenses.application?.avoid ?? '')}`
        : null,
    instead: (_m, c) => (c.garment ? `for a ${c.garment.name.toLowerCase()}, as it's listed for one` : null),
    ifMore: (c) => `for a ${c.garment?.name.toLowerCase() ?? 'garment'}`,
  },
  {
    key: 'breathability',
    value: (m) => breathabilityScore(m),
    weight: (_p, k) => 0.6 + (k.feels.includes('breathable') ? 2 : 0) + (k.feels.includes('light') ? 0.5 : 0),
    best: (m, c) => (breath(m) ? `Breathes the most of the ${c.n === 2 ? 'two' : 'three'}: ${lower(breath(m)!)}` : null),
    worst: (m, o) => (breath(m) && breath(o) ? `Breathes less than ${o.name}: ${lower(breath(m)!)} against ${lower(breath(o)!)}` : null),
    plain: (m) => (breath(m) ? `${breath(m)} breathability` : null),
    instead: () => 'for the most breathable option',
    ifMore: 'if breathability matters more',
  },
  {
    key: 'price',
    value: (m) => (priceMin(m) == null ? null : -priceMin(m)!),
    weight: (p, k) => p.affordability / 50 + (k.budget ? 1.5 : 0),
    best: (m) => (priceMin(m) != null ? `The lowest price here, from ₹${inr(priceMin(m)!)} / m` : null),
    worst: (m, o) =>
      priceMin(m) != null && priceMin(o) != null
        ? `Costs more than ${o.name}: from ₹${inr(priceMin(m)!)} / m against ₹${inr(priceMin(o)!)}`
        : null,
    plain: (m) => (priceMin(m) != null ? `From ₹${inr(priceMin(m)!)} / m` : null),
    instead: (m) => (priceMin(m) != null ? `for the lowest price, from ₹${inr(priceMin(m)!)} / m` : null),
    ifMore: 'if price matters more',
  },
  {
    key: 'smallest',
    value: (m, c) => {
      if (MODES[c.mode].availability === 'bulk') return null
      const q = metres(m.lenses.practical.smallestBuy)
      return q == null ? null : -q
    },
    weight: (p, _k, c) => (MODES[c.mode].availability === 'bulk' ? 0 : p.smallQty / 50),
    best: (m) => (smallText(m) ? `Easy to buy small: from ${smallText(m)}` : null),
    worst: (m, o) =>
      smallText(m) && smallText(o) ? `The smallest buy is ${smallText(m)}, against ${smallText(o)} for ${o.name}` : null,
    plain: (m) => (smallText(m) ? `Sold from ${smallText(m)}` : null),
    instead: (m) => (smallText(m) ? `for the smallest sample cut, ${smallText(m)}` : null),
    ifMore: 'if small cuts matter more',
  },
  {
    key: 'bulk',
    value: (m, c) => (MODES[c.mode].availability === 'bulk' && m.lenses.practical.bulkMOQ?.trim() ? bulkScore(m) : null),
    weight: (p, _k, c) => (MODES[c.mode].availability === 'bulk' ? p.smallQty / 50 : 0),
    best: (m) => `Easiest to buy in bulk: ${moq(m)}`,
    worst: (m, o) => `Harder to buy in bulk than ${o.name}: ${moq(m)} against ${moq(o)}`,
    plain: (m) => `Bulk from ${moq(m)}`,
    instead: (m) => `for bulk orders, ${moq(m)}`,
    ifMore: 'if bulk buying matters more',
  },
  {
    key: 'fluid',
    value: (m) => (stiff(m) == null ? null : -stiff(m)!),
    // asked for structure: a fluid drape is never a reason (it can still be a trade-off or a "choose instead")
    weight: (p, k, c) =>
      wantsFluid(p, k, c)
        ? Math.max(1, Math.abs(p.drape) / 50) + (k.feels.includes('fluid') ? 1 : 0)
        : wantsStructure(p, k, c)
          ? 0
          : 0.3,
    best: (m) => (drapeWord(m) ? `The most fluid drape here: ${drapeWord(m)}` : null),
    worst: (m, o) =>
      drapeWord(m) && drapeWord(o) ? `Stiffer than ${o.name}: ${drapeWord(m)} against ${drapeWord(o)}` : null,
    instead: () => 'for a fluid drape',
    ifMore: 'if a fluid drape matters more',
  },
  {
    key: 'structure',
    value: (m) => stiff(m),
    weight: (p, k, c) =>
      wantsStructure(p, k, c)
        ? Math.max(1, Math.abs(p.drape) / 50) + (k.feels.includes('structured') ? 1 : 0)
        : wantsFluid(p, k, c)
          ? 0
          : 0.3,
    best: (m) => (drapeWord(m) ? `Holds its shape best: ${drapeWord(m)}` : null),
    worst: (m, o) =>
      drapeWord(m) && drapeWord(o) ? `Holds its shape less than ${o.name}: ${drapeWord(m)} against ${drapeWord(o)}` : null,
    instead: () => 'for more structure',
    ifMore: 'if structure matters more',
  },
  {
    key: 'evidence',
    value: (m) => (m.evidence.length ? backed(m) : null),
    weight: (p) => p.sustainability / 50,
    best: (m) => {
      const n = backed(m)
      return n ? `Has the most verified or research-backed claims: ${n}` : null
    },
    worst: (m, o) => `Fewer verified or research-backed claims than ${o.name}: ${backed(m)} against ${backed(o)}`,
    plain: (m) => {
      const n = backed(m)
      return n ? `${n} verified or research-backed ${n === 1 ? 'claim' : 'claims'}` : null
    },
    instead: () => 'for the most research-backed claims',
    ifMore: 'if sustainability matters more',
  },
]

/* ─────────────────────────── the pick ─────────────────────────── */

export type Pick = {
  material: Material
  /** one line under the name */
  headline: string
  reasons: string[]
  tradeOff: string | null
  /** one per other material */
  instead: string[]
  /** "your priorities · a summer shirt" */
  basedOn: string
}

/** The priorities that matter most to this person, in words. */
function topPriorities(p: Priorities, mode: Mode) {
  const named: [number, string][] = [
    [p.sustainability, 'sustainability'],
    [p.affordability, 'price'],
    [p.smallQty, MODES[mode].availability === 'bulk' ? 'bulk buying' : 'small cuts'],
    [Math.abs(p.drape), p.drape < 0 ? 'a fluid drape' : 'structure'],
  ]
  return named
    .filter(([v]) => v >= 50)
    .sort((a, b) => b[0] - a[0])
    .slice(0, 2)
    .map(([, w]) => w)
}

/** Where each material sits on a row among the compared ones. */
function standing(row: Row, m: Material, all: Material[], c: Ctx) {
  const v = row.value(m, c)
  const vals = all.map((x) => row.value(x, c)).filter((x): x is number => x != null)
  if (v == null || vals.length < 2 || vals.every((x) => x === vals[0])) return null
  return { v, top: v === Math.max(...vals), bottom: v === Math.min(...vals) }
}

export function pickFor(
  all: Material[],
  p: Priorities,
  mode: Mode,
  making: Making,
  custom: boolean,
): Pick | null {
  if (all.length < 2) return null
  const c: Ctx = { garment: making.garment, mode, n: all.length }
  const reading = making.text ? readSearch(making.text) : null
  const feelTags = reading?.tags.filter((t) => making.feels.includes(t.id) && t.score) ?? []

  const total = (m: Material) => {
    let s = PRIORITY_WEIGHT * priorityScore(m, p, mode)
    if (c.garment) {
      const v = verdict(c.garment, m).kind
      if (v === 'good') s += GARMENT_BONUS
      if (v === 'careful') s -= GARMENT_PENALTY
    }
    for (const t of feelTags) s += FEEL_WEIGHT * t.score!(m)
    return s
  }

  // highest total wins; ties keep the table's order
  const scored = all.map((m, i) => ({ m, s: total(m), i })).sort((a, b) => b.s - a.s || a.i - b.i)
  const win = scored[0].m
  const others = all.filter((m) => m !== win)
  const weighted = ROWS.map((r) => ({ r, w: r.weight(p, making, c) })).sort((a, b) => b.w - a.w)

  // reasons: rows where the pick is best (values differ), most relevant first
  const reasons: string[] = []
  for (const { r, w } of weighted) {
    if (reasons.length >= MAX_REASONS || w < REASON_WEIGHT) break
    // a garment fit is a fact about the pick, worth saying even when the others fit too
    const fits = r.key === 'garment' && r.value(win, c) === 1
    const st = standing(r, win, all, c)
    if (!st?.top && !fits) continue
    const text = r.best(win, c)
    if (text) reasons.push(text)
  }

  // too few? say the plain values of the rows that matter most where it isn't the weakest
  for (const { r, w } of weighted) {
    if (reasons.length >= MIN_REASONS || w < FACT_WEIGHT) break
    if (!r.plain || r.value(win, c) == null || standing(r, win, all, c)?.bottom) continue
    if (r.best(win, c) && reasons.includes(r.best(win, c)!)) continue
    const text = r.plain(win, c)
    if (text && !reasons.includes(text)) reasons.push(text)
  }

  // trade-off: a garment conflict, else its weakest relevant row, else a known issue from the data
  let tradeOff: string | null = null
  for (const { r, w } of weighted) {
    if (w <= 0) continue
    const st = standing(r, win, all, c)
    if (!st?.bottom) continue
    const bestOther = others
      .filter((o) => r.value(o, c) != null)
      .sort((a, b) => r.value(b, c)! - r.value(a, c)!)[0]
    const text = bestOther && r.worst(win, bestOther, c)
    if (text) {
      tradeOff = text
      break
    }
  }
  if (!tradeOff) {
    const issue = win.lenses.experiment?.commonIssues?.split(/;|,(?![^(]*\))/)[0]?.trim()
    if (issue) tradeOff = `Known issue: ${lower(issue)}`
  }

  // choose instead: each other material's strongest row against the pick
  const runnerUp = scored[1]
  const instead = others.flatMap((o) => {
    const close = o === runnerUp.m && scored[0].s - runnerUp.s < CLOSE_CALL
    for (const { r } of weighted) {
      const vo = r.value(o, c)
      const vw = r.value(win, c)
      if (vo == null || vw == null || vo <= vw) continue
      // only a row where it's the best of all compared
      if (!standing(r, o, all, c)?.top) continue
      if (close) {
        const ifMore = typeof r.ifMore === 'function' ? r.ifMore(c) : r.ifMore
        return [`${o.name} is almost as good ${ifMore}`]
      }
      const text = r.instead(o, c)
      if (text) return [`${o.name} ${text}`]
    }
    return close ? [`${o.name} is almost as good`] : []
  })

  // the one-liner under the name
  const what = making.garment ? making.garment.name.toLowerCase() : null
  const feels = making.words.slice(0, 2)
  const tops = topPriorities(p, mode)
  const headline = what
    ? `Best fit for a ${[...feels, what].join(' ')}${tops.length ? `, weighed against ${tops.join(' and ')}` : ''}.`
    : feels.length && making.text
      ? `Best fit for “${making.text}”${tops.length ? `, weighed against ${tops.join(' and ')}` : ''}.`
      : tops.length
        ? `The best balance of what matters to you: ${tops.join(' and ')}.`
        : 'The best balance of the sliders as they are.'

  // "student defaults", "your priorities · a breathable summer shirt", or the search as typed
  const subject = what ? `a ${[...feels, what].join(' ')}` : making.text?.trim().toLowerCase() || null
  const basedOn = [custom ? 'your priorities' : `${MODES[mode].short} defaults`, subject].filter(Boolean).join(' · ')

  return { material: win, headline, reasons, tradeOff, instead, basedOn }
}
