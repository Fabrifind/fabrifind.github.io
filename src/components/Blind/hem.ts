import type { BlindStyle } from '../../config'

const SHAPES: Record<BlindStyle, { scallops: number; depth: number; ruche: number; wobble: number }> = {
  straight: { scallops: 0, depth: 0, ruche: 0, wobble: 0 },
  roman: { scallops: 0, depth: 0, ruche: 0, wobble: 1 },
  mix: { scallops: 4, depth: 5.5, ruche: 0.55, wobble: 1 },
  festoon: { scallops: 5, depth: 9, ruche: 1, wobble: 1 },
}

export const blindShape = (style: BlindStyle, mobile: boolean) => {
  const s = SHAPES[style]
  return { ...s, scallops: s.scallops ? Math.max(2, s.scallops - (mobile ? 2 : 0)) : 0 }
}

/** SVG mask for the hem: soft scallops plus a slightly irregular, hand-turned edge (wobble 0 = dead straight). */
export function hemMask(height: number, scallops: number, depth: number, wobbleAmt = 1) {
  const W = 1000
  const pts: string[] = []
  for (let x = W; x >= 0; x -= 8) {
    const wobble = wobbleAmt * (0.9 * Math.sin(x * 0.031) + 0.55 * Math.sin(x * 0.117 + 1.3))
    let lift = 0
    if (scallops) {
      const f = ((x / W) * scallops) % 1
      lift = depth * (1 - Math.sin(Math.PI * f))
    }
    const y = wobbleAmt ? Math.min(height, height - 1.8 - lift + wobble) : height - lift
    pts.push(`${x} ${y.toFixed(2)}`)
  }
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${W} ${height}' preserveAspectRatio='none'><path d='M0 0 H${W} V${height} L${pts.join(' L')} Z' fill='black'/></svg>`
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
}
