// The fit note's verdict, from the data only: lenses.application.garments,
// lenses.application.avoid and drapeSketch.stiffness. Tune the matching here.

import type { Material } from '../data/materials'
import type { Mode } from '../config/modes'
import { priceText } from '../data/materials'
import { shortLabel } from '../config/modes'
import { smallestShort } from '../material/profile'
import type { GarmentDef, GarmentTag } from './garments'

/** Words in "avoid" and the garment tags they rule out. */
export const AVOID_RULES: { re: RegExp; tags: GarmentTag[] }[] = [
  { re: /tailor|structure|sharp/i, tags: ['structured', 'tailored'] },
  { re: /drap|liquid|clingy|bias/i, tags: ['fluid'] },
  { re: /fitted|high-stress/i, tags: ['fitted'] },
  { re: /yardage/i, tags: ['yardage'] },
  { re: /sheen|shiny/i, tags: ['glossy'] },
]

export type Verdict = { kind: 'good' | 'careful' | 'try'; text: string }

const lower = (s: string) => s.trim().replace(/^./, (c) => c.toLowerCase())
const empty = (s: string | null | undefined) => !s || /^[—–-]?$/.test(s.trim())

export function verdict(g: GarmentDef, m: Material): Verdict {
  const app = m.lenses.application
  const garments = app?.garments ?? ''
  const avoid = app?.avoid ?? ''
  const list = garments
    .toLowerCase()
    .split(/,|;| and /)
    .map((s) => s.trim())
  const names = (item: string) =>
    g.match.some((w) => item.includes(w)) && !(g.unless ?? []).some((w) => item.includes(w))
  if (list.some(names)) {
    return { kind: 'good', text: `good match: suits ${lower(garments)}` }
  }
  if (!empty(avoid) && AVOID_RULES.some((r) => r.re.test(avoid) && r.tags.some((t) => g.tags.includes(t)))) {
    return { kind: 'careful', text: `careful: ${m.name} is best avoided for ${lower(avoid)}` }
  }
  return { kind: 'try', text: `worth trying: best for ${lower(garments || 'most garments')}` }
}

/** The three bracketed facts: drape, price (by mode) and what to avoid. */
export function facts(m: Material, mode: Mode) {
  const p = m.lenses.practical
  const qty =
    mode === 'student'
      ? (() => {
          const s = smallestShort(m)
          return s ? (/^\d/.test(s) ? `from ${s}` : s) : ''
        })()
      : shortLabel(p.bulkMOQ)
  return {
    drape: (m.lenses.basic.drape ?? 'not published').toLowerCase(),
    price: [priceText(m), qty].filter(Boolean).join(' · '),
    avoid: lower(m.lenses.application?.avoid ?? '') || 'nothing noted',
  }
}
