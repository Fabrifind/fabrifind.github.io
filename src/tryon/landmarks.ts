// Body landmarks on the womenswear photo (public/tryon/woman/base_front.webp),
// in the photo's own pixels (1024 × 1536). Press "D" on the try-on page to see
// them as dots over the photo, then nudge the numbers here.
//
// "Edges" are where the body (not the arms) meets the backdrop at that height:
// l = her right side (left of the picture), r = the other side.

export type Pt = readonly [number, number]

/** One horizontal level: its height, the body edges, and for the legs the inner edges too. */
export type Level = { y: number; l: number; r: number; inL?: number; inR?: number }

export type Landmarks = {
  /** centre line of the body */
  cx: number
  neck: { y: number; l: number; r: number; base: Pt }
  /** top of each shoulder where a strap sits (near the neck) */
  strapL: Pt
  strapR: Pt
  /** outer tip of each shoulder */
  shoulderL: Pt
  shoulderR: Pt
  armpitL: Pt
  armpitR: Pt
  bust: Level
  underbust: Level
  waist: Level
  /** where a low-rise waistband sits (top of the base skirt) */
  highHip: Level
  hip: Level
  /** hem of the base mini skirt */
  miniHem: Level
  /** where the legs part (inner thighs meet) */
  crotch: Pt
  midThigh: Level
  knee: Level
  midCalf: Level
  ankle: Level
  /** just above the feet: the lowest a hem should fall */
  floor: number
  /** arm centre lines from shoulder to wrist, with half-widths */
  armL: { pts: Pt[]; half: number[] }
  armR: { pts: Pt[]; half: number[] }
  /** the base outfit, so a redraw can match it exactly */
  bandeau: { top: number; topSide: number; bottom: number; bottomSide: number; l: number; r: number }
}

export const WOMAN: Landmarks = {
  cx: 508,
  neck: { y: 272, l: 470, r: 552, base: [510, 292] },
  strapL: [418, 300],
  strapR: [600, 300],
  shoulderL: [346, 336],
  shoulderR: [676, 336],
  armpitL: [404, 394],
  armpitR: [614, 394],
  bust: { y: 414, l: 401, r: 617 },
  underbust: { y: 458, l: 410, r: 604 },
  waist: { y: 526, l: 423, r: 593 },
  highHip: { y: 572, l: 404, r: 612 },
  hip: { y: 700, l: 376, r: 648 },
  miniHem: { y: 803, l: 367, r: 653 },
  crotch: [507, 820],
  midThigh: { y: 860, l: 383, r: 629, inL: 502, inR: 511 },
  knee: { y: 1000, l: 408, r: 606, inL: 502, inR: 511 },
  midCalf: { y: 1130, l: 400, r: 611, inL: 489, inR: 520 },
  ankle: { y: 1300, l: 435, r: 578, inL: 478, inR: 532 },
  floor: 1405,
  armL: {
    pts: [
      [370, 340],
      [367, 460],
      [359, 576],
      [345, 690],
      [338, 790],
    ],
    half: [30, 30, 31, 21, 20],
  },
  armR: {
    pts: [
      [645, 340],
      [647, 460],
      [656, 576],
      [671, 690],
      [677, 790],
    ],
    half: [30, 30, 31, 20, 18],
  },
  bandeau: { top: 358, topSide: 366, bottom: 457, bottomSide: 444, l: 400, r: 617 },
}

/** Every named point, for the debug overlay. */
export function debugPoints(L: Landmarks): { name: string; p: Pt }[] {
  const out: { name: string; p: Pt }[] = [
    { name: 'neck', p: L.neck.base },
    { name: 'strapL', p: L.strapL },
    { name: 'strapR', p: L.strapR },
    { name: 'shoulderL', p: L.shoulderL },
    { name: 'shoulderR', p: L.shoulderR },
    { name: 'armpitL', p: L.armpitL },
    { name: 'armpitR', p: L.armpitR },
    { name: 'crotch', p: L.crotch },
  ]
  const levels = ['bust', 'underbust', 'waist', 'highHip', 'hip', 'miniHem', 'midThigh', 'knee', 'midCalf', 'ankle'] as const
  for (const k of levels) {
    const v = L[k]
    out.push({ name: `${k}.l`, p: [v.l, v.y] }, { name: `${k}.r`, p: [v.r, v.y] })
    if (v.inL != null) out.push({ name: `${k}.inL`, p: [v.inL, v.y] })
    if (v.inR != null) out.push({ name: `${k}.inR`, p: [v.inR, v.y] })
  }
  L.armL.pts.forEach((p, i) => out.push({ name: `armL${i}`, p }))
  L.armR.pts.forEach((p, i) => out.push({ name: `armR${i}`, p }))
  return out
}
