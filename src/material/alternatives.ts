import { madeInIndia, materials, type Material } from '../data/materials'

export type Alternative = { material: Material; label: string }

/**
 * "Similar, but more accessible": materials whose fluidDrape score is within
 * one of this one AND that do better on affordability, small amounts, or are
 * made in India when this one isn't. Closest drape first. Fewer than three is
 * fine; the current material is never included.
 */
export function alternativesFor(current: Material, max = 3): Alternative[] {
  const s = current.sliderScoresDraft
  if (s?.fluidDrape == null) return []

  return materials
    .filter((m) => m.id !== current.id && m.sliderScoresDraft?.fluidDrape != null)
    .map((m) => {
      const o = m.sliderScoresDraft
      const gains = {
        affordability: (o.affordability ?? 0) - (s.affordability ?? 0),
        small: (o.smallQtyAvailability ?? 0) - (s.smallQtyAvailability ?? 0),
        india: madeInIndia(m) && !madeInIndia(current) ? 1 : 0,
      }
      return { m, distance: Math.abs(o.fluidDrape - s.fluidDrape), gains }
    })
    .filter(({ distance, gains }) => distance <= 1 && (gains.affordability > 0 || gains.small > 0 || gains.india > 0))
    .sort(
      (a, b) =>
        a.distance - b.distance ||
        total(b.gains) - total(a.gains) ||
        materials.indexOf(a.m) - materials.indexOf(b.m),
    )
    .slice(0, max)
    .map(({ m, gains }) => ({ material: m, label: labelFor(gains) }))
}

const total = (g: { affordability: number; small: number; india: number }) =>
  Math.max(0, g.affordability) + Math.max(0, g.small) + g.india

/** The one biggest reason it's more accessible, short enough for the card's tag. */
function labelFor(g: { affordability: number; small: number; india: number }) {
  if (g.affordability > 0 && g.affordability >= g.small) return 'more affordable'
  if (g.small > 0) return 'easier to get in small amounts'
  return 'made in India'
}
