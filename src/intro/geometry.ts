import { config } from '../config'

export type Dims = {
  W: number
  H: number
  mobile: boolean
  /** gathered strip height, hem included */
  G: number
  /** fabric length when fully lowered (viewport minus hem) */
  L: number
  /** height of the stacked pleats when gathered (G minus hem) */
  Gs: number
  /** height of one flat fabric section */
  h: number
  closedY: number
  restY: number
  cordX: number
}

export function readDims(): Dims {
  const W = window.innerWidth
  const H = window.innerHeight
  const mobile = W <= 720
  const G = mobile ? config.gatheredHeightMobile : config.gatheredHeight
  const L = H - config.hem
  const Gs = G - config.hem
  return {
    W,
    H,
    mobile,
    G,
    L,
    Gs,
    h: L / config.folds,
    closedY: Math.round(H * 0.65),
    restY: G + (mobile ? config.cordRestMobile : config.cordRest),
    cordX: W * (1 - (mobile ? 0.06 : config.cordInset)),
  }
}

/**
 * Roman-blind fabric conservation. `b` is the bottom edge of the pleated part.
 * Fabric above X still hangs flat; fabric below X is folded into pleats whose
 * height is a fixed ratio r of a flat section. Returns a function mapping a
 * point on the fabric (0..L) to its position on screen.
 */
export function fabricMap(b: number, d: Dims) {
  const rMin = d.Gs / d.L
  let r = rMin
  let X: number
  if (b >= d.Gs) {
    X = (b - d.L * r) / (1 - r)
  } else {
    // spring overshoot: squash the whole stack a touch further
    r = Math.max(b, 1) / d.L
    X = 0
  }
  return (y: number) => (y <= X ? y : X + (y - X) * r)
}

/** 0 when fully lowered, 1 when gathered. */
export function gatheredness(b: number, d: Dims) {
  return Math.min(1, Math.max(0, 1 - (b - d.Gs) / (d.L - d.Gs)))
}
