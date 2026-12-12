// How a fabric's stiffness (drapeSketch.stiffness in materials.json: 0 very
// fluid … about 0.6 structured) and sheen behave: used for "let it move" (how far
// and how long a garment swings) and its reduced-motion sentence.

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

export type Drape = {
  /** 0 = fluid, 1 = structured */
  t: number
  /** multiplies each garment's flare: fluid falls close to the legs, structured stands away */
  flare: number
  /** folds across a full skirt hem */
  folds: number
  /** 0–1: how soft (blurred) the fold shadows are */
  soft: number
  /** px the hem falls lower, fluid cloth hangs longer */
  drop: number
  /** hem wave height, px */
  wave: number
  /** 0–1: where long folds start down the skirt (fluid folds run from high up) */
  foldStart: number
  /** fold shadow strength */
  depth: number
  /** 0–1: highlights and the soft sheen along folds */
  sheen: number
  /** px the weave is bent along the folds */
  bend: number
  /** "let it move": relative swing and how long it keeps moving */
  swing: number
  swingMs: number
}

/** Stiffness used for the plain toile before any fabric is applied. */
export const TOILE_STIFFNESS = 0.3

export function drapeOf(stiffness: number, sheen: number): Drape {
  const t = clamp(stiffness / 0.6)
  return {
    t,
    flare: lerp(0.5, 1.4, t),
    folds: Math.round(lerp(12, 4, t)),
    soft: lerp(1, 0.05, t),
    drop: lerp(20, 0, t),
    wave: lerp(6, 11, t),
    foldStart: lerp(0.05, 0.55, t),
    depth: lerp(0.3, 0.4, t),
    sheen: clamp(sheen * 0.9 + (1 - t) * 0.12),
    bend: lerp(14, 4, t),
    swing: lerp(1, 0.12, t),
    swingMs: lerp(3600, 1400, t),
  }
}

/** One plain sentence for reduced motion: "<fabric> moves a lot / a little". */
export const movesText = (name: string, d: Drape) =>
  `${name} ${d.t < 0.45 ? 'moves a lot' : 'moves a little'}`
