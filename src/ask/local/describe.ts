/**
 * "I don't know the name, it was soft and cool and fell like water": turns a vague
 * memory of a fabric into clues, and scores the library against them. Every score
 * comes from a field in data/materials.json (hand-feel, drape, GSM, breathability,
 * family, garments). Nothing here adds a claim about a fabric. Fabrics the library
 * doesn't hold yet come from data/general-fabrics.json, and are only ever shown as
 * a general description.
 */
import { byId, materials, type Material } from '../../data/materials'
import generalRaw from '../../../data/general-fabrics.json'

/* ─────────────────────────── clues ─────────────────────────── */

export type ClueId =
  | 'soft'
  | 'cool'
  | 'warm'
  | 'flowing'
  | 'structured'
  | 'crisp'
  | 'bumpy'
  | 'smooth'
  | 'handmade'
  | 'thin'
  | 'see-through'
  | 'floaty'
  | 'heavy'
  | 'rough'
  | 'shiny'
  | 'matte'
  | 'silky'
  | 'papery'
  | 'plush'
  | 'ridged'
  | 'stretchy'
  | 'dupatta'
  | 'silk'
  | 'cotton'
  | 'airy'
  | 'like'

/** One thing the person remembers. `neg`: "not shiny". `rel`: "softer" than the fabric they compared it to. */
export type Clue = { id: ClueId; neg?: boolean; rel?: boolean }

const LABEL: Record<ClueId, string> = {
  soft: 'soft',
  cool: 'cool',
  warm: 'warm',
  flowing: 'flowing',
  structured: 'held its shape',
  crisp: 'crisp',
  bumpy: 'bumpy',
  smooth: 'smooth',
  handmade: 'looked handmade',
  thin: 'thin',
  'see-through': 'see-through',
  floaty: 'floaty',
  heavy: 'heavy',
  rough: 'rough',
  shiny: 'shiny',
  matte: 'matte',
  silky: 'silky',
  papery: 'papery',
  plush: 'plush',
  ridged: 'ridged',
  stretchy: 'stretchy',
  dupatta: 'like a dupatta',
  silk: 'a silk',
  cotton: 'a cotton',
  airy: 'airy',
  like: 'like',
}
const NOT: Partial<Record<ClueId, string>> = {
  structured: 'didn’t hold its shape',
  handmade: 'didn’t look handmade',
  dupatta: 'not like a dupatta',
  silk: 'not a silk',
  cotton: 'not a cotton',
}
const MORE: Partial<Record<ClueId, string>> = {
  soft: 'softer',
  cool: 'cooler',
  warm: 'warmer',
  flowing: 'more flowing',
  structured: 'stiffer',
  crisp: 'crisper',
  bumpy: 'bumpier',
  smooth: 'smoother',
  thin: 'lighter',
  heavy: 'heavier',
  rough: 'rougher',
  shiny: 'shinier',
  silky: 'silkier',
}

export const clueKey = (c: Clue) => `${c.neg ? '!' : ''}${c.rel ? '>' : ''}${c.id}`

export function clueLabel(c: Clue, base?: string | null): string {
  if (c.id === 'like') return `like ${base ? baseName(base) : 'it'}`
  if (c.rel) return c.neg ? `less ${LABEL[c.id]}` : (MORE[c.id] ?? `more ${LABEL[c.id]}`)
  return c.neg ? (NOT[c.id] ?? `not ${LABEL[c.id]}`) : LABEL[c.id]
}

/** Everyday words → clues. Longer phrases first, so "fell like water" isn't read as "like". */
const LEXICON: [ClueId, RegExp][] = [
  ['flowing', /\b(?:fell|falls?|fall(?:ing)?|flowed|poured|moved|hung) like water\b|\blike water\b|\bflow(?:ed|ing|s|y)?\b|\bfluid\b|\bslipp(?:ery|y)\b|\bslinky\b|\bliquid\b|\bdrap(?:ey|y)\b|\bswish(?:y|ed)?\b/],
  ['structured', /\bstood stiff\b|\bstands? stiff\b|\bstiff(?:ish)?\b|\b(?:held|holds?|kept|keeps) (?:its|it's|their|a) shape\b|\bstructured\b|\bboxy\b|\bstood (?:up|out|away)\b/],
  ['silky', /\bsilky\b|\bsilk-like\b|\blike silk\b/],
  ['see-through', /\bsee[- ]?through\b|\bsheer\b|\btransparent\b|\btranslucent\b/],
  ['handmade', /\b(?:looked |looks |look )?hand[- ]?made\b|\bhand[- ]?woven\b|\bhand[- ]?loom(?:ed)?\b|\bhand[- ]?spun\b/],
  ['bumpy', /\bbump(?:y|s)\b|\buneven(?: threads?| weave| texture| yarns?)?\b|\bslub(?:by|s)?\b|\btextured\b|\bknobb?ly\b|\bnubby\b|\blumpy\b|\bgrainy\b|\bcrinkl(?:y|ed)\b|\bthick and thin\b/],
  ['papery', /\bpaper(?:y|-like)?\b|\blike paper\b|\bcrunchy\b|\bcrackly\b/],
  ['plush', /\bplush\b|\bvelvety\b|\bfuzzy\b|\bfurry\b|\bfluffy\b|\bhad a pile\b/],
  ['ridged', /\bridge[sd]\b|\bribbed\b|\bribs\b|\bcorded\b|\bwales\b/],
  ['stretchy', /\bstretch(?:y|ed|es)?\b|\belastic\b|\bspringy\b/],
  ['dupatta', /\bdupattas?\b|\bscarf\b|\bscarves\b|\bstoles?\b|\bsarees?\b|\bsaris?\b|\bodhnis?\b/],
  ['floaty', /\bfloat(?:y|ed|ing|s)?\b|\bwispy\b|\bfeathery\b|\bfloaty\b/],
  ['thin', /\bthin\b|\blight ?weight\b|\blight\b|\bflimsy\b|\bfeather[- ]light\b/],
  ['heavy', /\bheavy\b|\bthick\b|\bchunky\b|\bsubstantial\b|\bweighty\b|\bdense\b/],
  ['rough', /\brough\b|\bscratch(?:y|ed)\b|\bcoarse\b|\bharsh\b|\bitch(?:y|ed)\b|\bdry\b|\bwiry\b/],
  ['crisp', /\bcrisp(?:y)?\b|\bcrunchy\b/],
  ['shiny', /\bshin(?:y|e|ed|ing)\b|\bgloss(?:y)?\b|\bsheen\b|\blustr(?:ous|e)\b|\bshimmer\w*\b|\bsatiny\b|\bsparkl\w*\b/],
  ['matte', /\bmatte?\b|\bdull\b/],
  ['smooth', /\bsmooth\b/],
  ['soft', /\bsoft\b|\blike an? (?:old )?t-?shirt\b|\bt-?shirt\b|\bbuttery\b|\bgentle\b/],
  ['cool', /\bcool(?:ing)?\b|\bcold\b|\bchilly\b/],
  ['warm', /\bwarm\b|\bcos(?:y|ie)\b|\bcozy\b|\btoasty\b/],
  ['airy', /\bairy\b|\bbreath(?:able|ed|es)\b/],
  ['silk', /\bsilk\b/],
  ['cotton', /\bcotton\b/],
]

/** "softer", "heavier": compared with the fabric they named, or on its own. */
const COMPARATIVES: [ClueId, RegExp][] = [
  ['soft', /\bsofter\b/],
  ['heavy', /\bheavier\b|\bthicker\b/],
  ['thin', /\blighter\b|\bthinner\b/],
  ['smooth', /\bsmoother\b/],
  ['rough', /\brougher\b|\bscratchier\b|\bdrier\b|\bcoarser\b/],
  ['crisp', /\bcrisper\b/],
  ['structured', /\bstiffer\b/],
  ['warm', /\bwarmer\b/],
  ['cool', /\bcooler\b/],
  ['shiny', /\bshinier\b|\bglossier\b/],
  ['flowing', /\bdrapier\b|\bflowier\b|\bmore fluid\b|\bmore flowing\b/],
  ['silky', /\bsilkier\b/],
  ['bumpy', /\bbumpier\b/],
]

/** The names people use for fabrics in the library. */
const EXTRA_NAMES: Record<string, string[]> = {
  tencel: ['tencel', 'lyocell'],
  linen: ['linen', 'flax'],
  banana: ['banana fibre', 'banana fiber', 'banana'],
  cupro: ['cupro', 'bemberg'],
  'eri-silk': ['eri silk', 'eri', 'ahimsa silk', 'peace silk'],
  'handloom-cotton': ['handloom cotton', 'khadi', 'mulmul'],
}
const namesOf = (m: Material) => {
  const short = m.name.replace(/\s*\(.*?\)/g, '').replace(/\s*\/.*$/, '').trim().toLowerCase()
  return [...new Set([...(EXTRA_NAMES[m.id] ?? []), short])].sort((a, b) => b.length - a.length)
}
const shortOf = (m: Material) => m.name.replace(/\s*\(.*?\)/g, '').trim()
const baseName = (id: string) => {
  const m = byId(id)
  if (!m) return id
  const s = shortOf(m)
  return /^tencel/i.test(s) ? 'Tencel' : s.charAt(0).toLowerCase() + s.slice(1)
}

const FILLERS = /\b(?:u+m+|u+h+m*|e+r+m*|h+m+|you know|i think|i guess|i mean|i suppose|kind of|kinda|sort of|sorta|basically|actually|literally|honestly|so yeah|yeah)\b/g
const INTENSIFIERS = '(?:very|too|really|that|so|at all|super|particularly|overly|remotely|exactly|quite|even|much|properly)'
const NEG_BEFORE = new RegExp(`(?:\\bnot|n't|\\bno|\\bnever|\\bwithout|\\bnor|\\bnothing)\\s+(?:${INTENSIFIERS}\\s+)*(?:a\\s+|an\\s+)?$`)

/** Lower case, curly quotes straightened, filler words dropped. */
export function cleanDescription(q: string) {
  return q
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(FILLERS, ' ')
    // "like" as a filler: "it was, like, soft", "like, it felt…"
    .replace(/(^|[,.;!?]\s*)like\s*,/g, '$1')
    .replace(/\blike\s*,\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export type Parsed = { clues: Clue[]; base: string | null; named: string[] }

/** Clues, in the order they were said. A later clue replaces an earlier one about the same thing. */
export function parseDescription(q: string): Parsed {
  let text = ` ${cleanDescription(q)} `
  const found: { at: number; end: number; clue: Clue }[] = []
  const take = (start: number, end: number) => {
    text = text.slice(0, start) + ' '.repeat(end - start) + text.slice(end)
  }

  // a fabric they compare it with: "like linen", "linen-like", "similar to modal"
  let base: string | null = null
  const named: string[] = []
  for (const m of materials) {
    for (const n of namesOf(m)) {
      const re = new RegExp(`\\b${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:[- ]like)?\\b`)
      const hit = re.exec(text)
      if (!hit) continue
      const before = text.slice(Math.max(0, hit.index - 30), hit.index)
      const compared = /(?:like|similar to|as|than|resembl\w*|reminded me of|close to)\s+(?:an?\s+|the\s+|some\s+)?$/.test(before) || /like$/.test(hit[0])
      named.push(m.id)
      if (compared || !base) base = base ?? m.id
      found.push({ at: hit.index, end: hit.index + hit[0].length, clue: { id: 'like' } })
      take(hit.index, hit.index + hit[0].length)
      break
    }
  }
  if (found.filter((f) => f.clue.id === 'like').length > 1) {
    // only the first fabric they compared it with counts
    const first = found.findIndex((f) => f.clue.id === 'like')
    for (let i = found.length - 1; i > first; i--) if (found[i].clue.id === 'like') found.splice(i, 1)
  }

  const scan = (list: [ClueId, RegExp][], rel: boolean) => {
    for (const [id, re] of list) {
      const g = new RegExp(re.source, 'g')
      let hit: RegExpExecArray | null
      while ((hit = g.exec(text))) {
        const before = text.slice(Math.max(0, hit.index - 40), hit.index)
        let neg = NEG_BEFORE.test(before)
        // "less shiny", "more flowing"
        const lessMore = /\b(less|more)\s+$/.exec(before)
        const isRel = rel || !!lessMore
        if (lessMore?.[1] === 'less') neg = true
        found.push({ at: hit.index, end: hit.index + hit[0].length, clue: { id, neg: neg || undefined, rel: (isRel && !!base) || undefined } })
        take(hit.index, hit.index + hit[0].length)
      }
    }
  }
  scan(COMPARATIVES, true)
  scan(LEXICON, false)

  found.sort((a, b) => a.at - b.at)
  // "not shiny or slippery": the "not" carries over an "or"
  for (let i = 1; i < found.length; i++) {
    const gap = text.slice(found[i - 1].end, found[i].at)
    if (found[i - 1].clue.neg && /^\s*,?\s*(?:or|nor)\s+$/.test(gap)) found[i].clue.neg = true
  }

  const clues: Clue[] = []
  for (const { clue } of found) {
    if (clue.id === 'like' && !base) continue
    const at = clues.findIndex((c) => c.id === clue.id)
    if (at >= 0) clues.splice(at, 1)
    clues.push(clue)
  }
  return { clues: dropOpposites(clues), base, named }
}

/** A newer clue cancels an older opposite one: "soft … actually quite rough". */
const OPPOSITE: Partial<Record<ClueId, ClueId[]>> = {
  soft: ['rough'],
  rough: ['soft', 'smooth', 'silky'],
  cool: ['warm'],
  warm: ['cool'],
  flowing: ['structured'],
  structured: ['flowing', 'floaty'],
  smooth: ['bumpy', 'rough'],
  bumpy: ['smooth', 'silky'],
  thin: ['heavy'],
  heavy: ['thin', 'floaty', 'see-through'],
  floaty: ['heavy', 'structured'],
  shiny: ['matte'],
  matte: ['shiny', 'silky'],
  silky: ['matte', 'rough', 'bumpy'],
}
function dropOpposites(clues: Clue[]): Clue[] {
  const out: Clue[] = []
  for (const c of clues) {
    for (let i = out.length - 1; i >= 0; i--) {
      const o = out[i]
      const clash = (!c.neg && !o.neg && OPPOSITE[c.id]?.includes(o.id)) || (o.id === c.id && !!o.neg !== !!c.neg)
      if (clash) out.splice(i, 1)
    }
    out.push(c)
  }
  return out
}

/** Adds newer clues to older ones: the newer one wins on the same thing. */
export function mergeClues(old: Clue[], add: Clue[]): Clue[] {
  const kept = old.filter((o) => !add.some((a) => a.id === o.id))
  return dropOpposites([...kept, ...add])
}

/* ─────────────────────────── scoring, from the data only ─────────────────────────── */

const feel = (m: Material) => (m.lenses.basic.handFeel ?? []).map((x) => x.toLowerCase())
const has = (m: Material, word: string) => feel(m).some((f) => f === word)
const hasPart = (m: Material, re: RegExp) => feel(m).some((f) => re.test(f))

const DRAPE_FLUID: Record<string, number> = { fluid: 1, soft: 0.6, 'soft, medium': 0.5, medium: 0.35, 'medium-crisp': 0.15, crisp: 0.05, structured: 0 }
const DRAPE_STRUCT: Record<string, number> = { structured: 1, crisp: 0.85, 'medium-crisp': 0.7, medium: 0.4, 'soft, medium': 0.2, soft: 0.15, fluid: 0 }
const drapeKey = (m: Material) => (m.lenses.basic.drape ?? '').toLowerCase().trim()

function gsmRange(m: Material): [number, number] | null {
  const nums = (m.lenses.basic.gsm ?? '').match(/\d+/g)
  if (!nums) return null
  const [a, b] = nums.map(Number)
  return [a, b ?? a]
}
const gsmMid = (m: Material) => {
  const r = gsmRange(m)
  return r ? (r[0] + r[1]) / 2 : null
}

/** How well a fabric shows one clue, 0 to 1, from its library entry. 0.5 means the library can't tell. */
function absolute(m: Material, id: ClueId): number {
  const g = gsmRange(m)
  switch (id) {
    case 'soft':
      if (has(m, 'soft')) return 1
      if (has(m, 'silky')) return 0.7
      if (has(m, 'smooth')) return 0.6
      if (hasPart(m, /soft/)) return 0.5
      if (hasPart(m, /^(dry|crisp|wiry|papery)$/)) return 0.1
      return 0.4
    case 'cool':
      return has(m, 'cool') ? 1 : has(m, 'warm') ? 0 : 0.35
    case 'warm':
      return has(m, 'warm') ? 1 : has(m, 'cool') ? 0 : 0.35
    case 'flowing':
      return DRAPE_FLUID[drapeKey(m)] ?? 0.4
    case 'structured':
      return DRAPE_STRUCT[drapeKey(m)] ?? 0.4
    case 'crisp':
      return Math.max(has(m, 'crisp') ? 1 : 0, hasPart(m, /^(papery|wiry)$/) ? 0.7 : 0, (DRAPE_STRUCT[drapeKey(m)] ?? 0.4) * 0.85)
    case 'bumpy':
      if (hasPart(m, /^(slubby|textured)$/)) return 1
      if (hasPart(m, /linen-like|wiry/)) return 0.45
      if (hasPart(m, /^(smooth|silky)$/)) return 0
      return 0.2
    case 'smooth':
      if (hasPart(m, /^(smooth|silky)$/)) return 1
      if (hasPart(m, /^(slubby|textured|dry|wiry|papery)$/)) return 0
      return 0.4
    case 'handmade':
      if (/handloom|khadi/i.test(`${m.name} ${m.alsoCalled ?? ''}`)) return 1
      return /handloom|hand-?woven/i.test(m.lenses.application?.techniques ?? '') ? 0.7 : 0
    case 'thin':
      if (!g) return 0.4
      return g[0] <= 70 ? 1 : g[0] <= 100 ? 0.75 : g[0] <= 130 ? 0.4 : 0.15
    case 'see-through':
      // the library records weight, not how sheer a fabric is: never more than "can't tell"
      if (!g) return 0.3
      return g[0] <= 60 ? 0.5 : g[0] <= 80 ? 0.4 : 0.15
    case 'floaty':
      return (absolute(m, 'thin') + absolute(m, 'flowing')) / 2
    case 'heavy':
      if (!g) return 0.4
      return g[1] >= 180 ? 1 : g[1] >= 160 ? 0.6 : g[1] >= 140 ? 0.35 : 0.1
    case 'rough':
      if (hasPart(m, /^(dry|wiry|papery)$/)) return 1
      if (has(m, 'crisp')) return 0.7
      if (hasPart(m, /^(slubby|textured)$/)) return 0.5
      if (hasPart(m, /^(soft|silky|smooth)$/)) return 0
      return 0.3
    case 'shiny':
      if (hasPart(m, /sheen|\bshin|gloss|lustr/)) return 1
      if (has(m, 'silky')) return 0.8
      if (has(m, 'matte')) return 0
      if (has(m, 'smooth')) return 0.4
      return 0.25
    case 'matte':
      if (has(m, 'matte')) return 1
      if (hasPart(m, /sheen|\bshin|gloss|lustr|^silky$/)) return 0
      if (has(m, 'smooth')) return 0.3
      return 0.5
    case 'silky':
      if (has(m, 'silky')) return 1
      if (has(m, 'smooth')) return 0.6
      if (hasPart(m, /^(matte|dry|wiry|papery|slubby)$/)) return 0
      return 0.3
    case 'papery':
      if (has(m, 'papery')) return 1
      if (hasPart(m, /^(crisp|dry|wiry)$/)) return 0.5
      return 0.05
    case 'plush':
    case 'ridged':
      // no fabric in the library is described this way yet
      return hasPart(m, new RegExp(id)) ? 1 : 0.05
    case 'stretchy':
      return hasPart(m, /stretch/) ? 1 : 0.1
    case 'dupatta':
      return /scar(f|ves)|stoles?|shawls?|sarees?|dupattas?/i.test(m.lenses.application?.garments ?? '') ? 1 : 0.2
    case 'silk':
      if (m.family === 'Animal protein fibre') return 1
      return /\bsilk\b/i.test(m.alsoCalled ?? '') ? 0.4 : 0
    case 'cotton':
      return m.family === 'Natural seed fibre' ? 1 : 0
    case 'airy': {
      const b = (m.lenses.basic.breathability ?? '').toLowerCase()
      return hasPart(m, /^airy$/) || b === 'very high' ? 1 : b === 'high' ? 0.75 : 0.3
    }
    case 'like':
      return 0.5
  }
}

/** How close a fabric is to the one they compared it with: family, drape and hand-feel. */
function likeness(m: Material, base: Material): number {
  if (m.id === base.id) return 1
  let s = m.family === base.family ? 0.45 : 0
  const df = Math.abs((DRAPE_STRUCT[drapeKey(m)] ?? 0.4) - (DRAPE_STRUCT[drapeKey(base)] ?? 0.4))
  s += 0.3 * (1 - Math.min(1, df * 2))
  const bf = feel(base)
  const shared = feel(m).filter((f) => bf.includes(f)).length
  s += 0.25 * (bf.length ? shared / bf.length : 0)
  return Math.min(1, s)
}

/** "heavier than linen": compared with the named fabric, not on its own. */
function relative(m: Material, base: Material, id: ClueId): number {
  if (id === 'heavy' || id === 'thin') {
    const a = gsmMid(m)
    const b = gsmMid(base)
    if (a == null || b == null) return 0.4
    const d = id === 'heavy' ? a - b : b - a
    return d > 5 ? 1 : d >= -5 ? 0.4 : 0
  }
  const d = absolute(m, id) - absolute(base, id)
  return d > 0.1 ? 1 : d >= -0.1 ? 0.4 : 0
}

export function clueScore(m: Material, c: Clue, base: Material | null): number {
  if (c.id === 'like') return base ? likeness(m, base) : 0.5
  const s = c.rel && base ? relative(m, base, c.id) : absolute(m, c.id)
  return c.neg ? 1 - s : s
}

/* ─────────────────────────── general descriptions (not in the library) ─────────────────────────── */

export type GeneralFabric = { id: string; name: string; description: string; clues: ClueId[]; closest: string }

const ALL_GENERAL: GeneralFabric[] = (generalRaw as { fabrics: GeneralFabric[] }).fabrics

/** Only fabrics the library doesn't hold yet: once one is added to materials.json, its example drops out. */
export function generalFabrics(): GeneralFabric[] {
  const inLibrary = (g: GeneralFabric) =>
    materials.some((m) => {
      const names = [m.id, ...namesOf(m), ...(m.alsoCalled ?? '').toLowerCase().split(/[;,]\s*/)]
      return m.id === g.id || names.some((n) => n.trim() === g.name.toLowerCase() || n.trim() === g.id)
    })
  return ALL_GENERAL.filter((g) => !inLibrary(g) && byId(g.closest))
}

function generalScore(g: GeneralFabric, c: Clue): number {
  if (c.id === 'like') return 0.4
  const yes = g.clues.includes(c.id) || (c.id === 'thin' && g.clues.includes('floaty')) || (c.id === 'soft' && g.clues.includes('plush'))
  const no = (OPPOSITE[c.id] ?? []).some((o) => g.clues.includes(o))
  const s = yes ? 1 : no ? 0 : 0.4
  if (!c.neg) return s
  return yes ? 0 : no ? 1 : 0.5
}

/* ─────────────────────────── matching ─────────────────────────── */

export type Strength = 'Strong match' | 'Possible match' | 'Weak match'
export type Scored = { clue: Clue; s: number }
export type LibraryMatch = { kind: 'library'; id: string; total: number; fits: Clue[]; misses: Clue[]; partly: Clue[]; strength: Strength }
export type GeneralMatch = { kind: 'general'; fabric: GeneralFabric; fits: Clue[]; misses: Clue[]; partly: Clue[]; strength: Strength }

const FIT = 0.6
const MISS = 0.3

/** By how many clues fit: a clue it goes against keeps it from being a strong match. */
function strength(fits: number, misses: number, n: number): Strength {
  const r = n ? fits / n : 0
  return r >= 0.75 && misses === 0 ? 'Strong match' : r >= 0.5 ? 'Possible match' : 'Weak match'
}

function split(scored: Scored[]) {
  return {
    fits: scored.filter((x) => x.s >= FIT).map((x) => x.clue),
    misses: scored.filter((x) => x.s <= MISS).map((x) => x.clue),
    partly: scored.filter((x) => x.s > MISS && x.s < FIT).map((x) => x.clue),
  }
}

export type Matches = {
  library: LibraryMatch[]
  /** a fabric not in the library that fits better than anything in it */
  general: GeneralMatch | null
  /** the top two are too close to tell apart */
  close: boolean
}

export function matchDescription(clues: Clue[], baseId: string | null): Matches {
  const base = baseId ? (byId(baseId) ?? null) : null
  const compared = !!base && clues.some((c) => c.rel)
  const n = clues.length
  const library = materials
    // "like linen but softer" starts from linen and looks past it
    .filter((m) => !(compared && m.id === base!.id))
    .map((m): LibraryMatch => {
      const scored = clues.map((clue) => ({ clue, s: clueScore(m, clue, base) }))
      const parts = split(scored)
      return { kind: 'library', id: m.id, total: scored.reduce((t, x) => t + x.s, 0), ...parts, strength: strength(parts.fits.length, parts.misses.length, n) }
    })
    .sort((a, b) => b.total - a.total || b.fits.length - a.fits.length)

  let general: GeneralMatch | null = null
  if (n >= 2) {
    const top = library[0]
    const best = generalFabrics()
      .map((g) => {
        const scored = clues.map((clue) => ({ clue, s: generalScore(g, clue) }))
        return { g, ...split(scored), total: scored.reduce((t, x) => t + x.s, 0) }
      })
      .filter((x) => x.misses.length === 0 && x.fits.length >= 2 && x.fits.length >= Math.ceil(n * 0.75))
      .sort((a, b) => b.fits.length - a.fits.length || b.total - a.total)[0]
    if (best && (!top || best.fits.length > top.fits.length)) {
      general = { kind: 'general', fabric: best.g, fits: best.fits, misses: best.misses, partly: best.partly, strength: strength(best.fits.length, best.misses.length, n) }
    }
  }

  const [a, b] = library
  const close = !general && !!a && !!b && a.fits.length === b.fits.length && a.total - b.total < 0.5
  return { library, general, close }
}

/* ─────────────────────────── questions ─────────────────────────── */

export type Question = { id: string; text: string; options: string[] }

/** Each question splits on two clues; its answers are words the parser already knows. */
const QUESTIONS: { id: string; text: string; a: ClueId; b: ClueId; options: [string, string] }[] = [
  { id: 'silky-matte', text: 'Did it feel silky or matte?', a: 'silky', b: 'matte', options: ['Silky', 'Matte'] },
  { id: 'flow-shape', text: 'Did it flow, or hold its shape?', a: 'flowing', b: 'structured', options: ['It flowed', 'It held its shape'] },
  { id: 'smooth-bumpy', text: 'Was the surface smooth, or a bit bumpy?', a: 'smooth', b: 'bumpy', options: ['Smooth', 'A bit bumpy'] },
  { id: 'cool-warm', text: 'Did it feel cool or warm against your skin?', a: 'cool', b: 'warm', options: ['Cool', 'Warm'] },
  { id: 'thin-thick', text: 'Was it thin, or quite thick?', a: 'thin', b: 'heavy', options: ['Thin', 'Quite thick'] },
  { id: 'soft-rough', text: 'Was it soft, or dry and rough?', a: 'soft', b: 'rough', options: ['Soft', 'Dry and rough'] },
]
export const NOT_SURE = 'Not sure'

/** With nothing to go on yet. */
export const OPENER: Question = {
  id: 'opener',
  text: 'What do you remember most about how it felt?',
  options: ['Soft and flowing', 'Crisp, held its shape', 'Bumpy, looked handmade', 'Thin and see-through'],
}

const touches = (clues: Clue[], q: (typeof QUESTIONS)[number]) =>
  clues.some((c) => c.id === q.a || c.id === q.b || (OPPOSITE[q.a] ?? []).includes(c.id) || (OPPOSITE[q.b] ?? []).includes(c.id))

/**
 * The question that best tells the candidates apart. With two close matches,
 * the one that splits those two; with one clue, the one that splits the library most.
 */
export function pickQuestion(clues: Clue[], baseId: string | null, between: string[]): Question | null {
  const base = baseId ? (byId(baseId) ?? null) : null
  const pool = between.map((id) => byId(id)).filter((m): m is Material => !!m)
  const ms = pool.length >= 2 ? pool : materials
  let best: { q: (typeof QUESTIONS)[number]; spread: number } | null = null
  for (const q of QUESTIONS) {
    if (touches(clues, q)) continue
    const vals = ms.map((m) => clueScore(m, { id: q.a }, base) - clueScore(m, { id: q.b }, base))
    const spread = Math.max(...vals) - Math.min(...vals)
    if (!best || spread > best.spread) best = { q, spread }
  }
  if (!best || best.spread < 0.3) return null
  return { id: best.q.id, text: best.q.text, options: [...best.q.options, NOT_SURE] }
}

/* ─────────────────────────── where a search goes ─────────────────────────── */

/** "I saw…", "I don't know the name", "it felt like…": a memory of a fabric, not a brief. */
export const MEMORY =
  /\b(?:i (?:once |just )?saw|i'?ve seen|i (?:remember|recall)|(?:don'?t|do not|dont) know (?:the|its|it'?s|what)|not sure what (?:it'?s|it is|it was) called|forgot (?:the|its) name|what (?:is|was) (?:this|that|it) (?:fabric|called|material)|what fabric (?:is|was)|it (?:felt|fell|looked|was|had|draped|hung|seemed|moved)|felt like|looked like|looked hand|reminded me)\b/

/** Words that make it a design brief: what it's for, the season, the budget, a question. */
const BRIEF =
  /\d|₹|\b(?:design\w*|making|make|collection|range|for (?:a|an|my|the|our)|summer|winter|monsoon|festive|budget|under|price\w*|cheap\w*|afford\w*|eco\w*|sustainab\w*|bulk|metres?|gsm|certif\w*|gots|samples?|buy|sellers?|jury|dress(?:es)?|shirts?|blouses?|kurtas?|trousers|jackets?|blazers?|linings?|bags?|loungewear|garments?|why|how|what does|what is|compare|vs|versus)\b/

/** A memory or a description without a name goes to Ask Fabrifind; a clear brief to the results. */
export function isDescription(q: string): boolean {
  const t = cleanDescription(q)
  if (!t) return false
  if (MEMORY.test(t)) return true
  if (BRIEF.test(t)) return false
  const p = parseDescription(q)
  // they named a library fabric outright ("handloom cotton"): that's a search for it
  const comparedOnly = p.named.length === 0 || /\b(?:like|similar to|than|resembl\w*)\b|-like\b/.test(t)
  if (!comparedOnly) return false
  // plain adjectives ("flowy and soft") stay a search; words people use for a fabric they remember don't
  const remembered = p.clues.some((c) => c.neg || c.rel || c.id === 'like' || DESCRIBE_ONLY.includes(c.id)) || /\blike an? \w+/.test(t)
  return p.clues.length >= 2 && remembered
}

/** Clues people give for a fabric they've seen, rather than one they're choosing for a design. */
const DESCRIBE_ONLY: ClueId[] = ['bumpy', 'papery', 'see-through', 'shiny', 'rough', 'plush', 'ridged', 'handmade', 'floaty', 'stretchy']
