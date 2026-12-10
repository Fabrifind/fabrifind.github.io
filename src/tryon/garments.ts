// Every garment on the try-on rail. Womenswear styles are drawn from the body
// landmarks (method 3A) until a photo layer exists for them (see manifest.ts).
//
// Each garment says: its name, a small line drawing, which landmarks it uses,
// its length and ease, tags for the fit note, and whether it covers the top,
// the bottom or both (whatever it doesn't cover stays as the base outfit).

import type { ModelId } from './manifest'
import type { Landmarks, Pt } from './landmarks'
import type { Drape } from './drape'
import { clamp, curve, lerp, lines, mirror, outline, pt, rng, smooth, wedge, xAt } from './geometry'

/* ───────────────────────── types ───────────────────────── */

export type GarmentTag = 'fluid' | 'structured' | 'tailored' | 'everyday' | 'fitted' | 'yardage' | 'glossy'

export type Fold = { d: string; kind: 'dark' | 'light'; o: number }
export type Line = { d: string; kind: 'seam' | 'edge' | 'crease' }
export type Glow = { cx: number; cy: number; rx: number; ry: number; o: number }

/** One cut piece of cloth, drawn in order. */
export type Piece = {
  key: string
  /** closed outline */
  d: string
  /** 'sleeve' pieces are drawn over her arms; 'body' pieces under them */
  layer: 'body' | 'sleeve'
  /** part of the lower garment that sways with "let it move" */
  sway?: boolean
  /** open paths where the cloth turns away from the light (the sides) */
  edges: string[]
  folds: Fold[]
  lines: Line[]
  glows: Glow[]
  buttons?: Pt[]
  /** 0–1: extra shadow, e.g. an under-collar */
  shade?: number
  /** px of side shading; narrow pieces (sleeves) get less */
  edgeWidth?: number
}

export type GarmentDef = {
  id: string
  name: string
  model: ModelId
  covers: 'top' | 'bottom' | 'both'
  /** where it ends, in words */
  length: string
  /** px of room over the body at the loosest point */
  ease: number
  uses: (keyof Landmarks)[]
  tags: GarmentTag[]
  /** words that name it in a material's "garments" list (lower case) */
  match: string[]
  /** list items with these words are about another garment ("slip dresses" isn't an A-line dress) */
  unless?: string[]
  /** weave scale on this garment: finer on slips, a little larger on jackets */
  texture: number
  /** a small line drawing, 48 × 48 */
  icon: string
  build?: (L: Landmarks, D: Drape, seed: string) => Piece[]
}

/* ───────────────────────── shared pieces ───────────────────────── */

const piece = (p: Partial<Piece> & Pick<Piece, 'key' | 'd'>): Piece => ({
  layer: 'body',
  edges: [],
  folds: [],
  lines: [],
  glows: [],
  ...p,
})

// top of her shoulders, from the shoulder tip in to the neck (her right side; mirrored for the left)
const SHOULDER_LINE: Pt[] = [
  [340, 345],
  [352, 322],
  [372, 309],
  [400, 301],
  [430, 293],
  [460, 284],
  [472, 272],
]
const shoulderY = (x: number, cx: number) => {
  const xx = x > cx ? 2 * cx - x : x
  // SHOULDER_LINE is x-increasing; swapped, xAt reads it as y = f(x)
  return xAt(
    SHOULDER_LINE.map(([x, y]) => [y, x] as Pt),
    xx,
  )
}

/** A strap from the top of a bodice, up and just over the shoulder. */
function straps(L: Landmarks, x: number, fromY: number, w: number): Piece[] {
  const m = mirror(L.cx)
  const top = shoulderY(x, L.cx) - 4
  const left: Pt[] = [
    [x - w / 2, fromY + 6],
    [x - w / 2 + 2, top + 2],
    [x + w / 2 + 2, top - 1],
    [x + w / 2, fromY + 6],
  ]
  return (['L', 'R'] as const).map((s) => {
    const pts = s === 'L' ? left : left.map(m).reverse()
    return piece({
      key: `strap${s}`,
      d: `M ${pt(pts[0])}${lines(pts)} Z`,
    })
  })
}

type SkirtSpec = {
  key: string
  /** top edge, left to right */
  top: Pt[]
  /** her right side, from the top-left corner down (the hem corner is added) */
  side: Pt[]
  hemY: number
  /** half the hem width, flare included */
  hemHalf: number
  /** fold count relative to the fabric's own */
  fullness: number
  /** where long folds may begin */
  foldTop: number
  gathers?: number
  /** knife pleats instead of free folds */
  pleats?: number
  dropScale?: number
  waveScale?: number
  sway?: boolean
}

/** Any skirt-like piece: sides, a waved hem, and folds that run down into the hem. */
function skirt(L: Landmarks, D: Drape, rand: () => number, s: SkirtSpec): Piece {
  const cx = L.cx
  const m = mirror(cx)
  const hemY = s.hemY + D.drop * (s.dropScale ?? 1)
  const wave = D.wave * (s.waveScale ?? 1)
  const hemL: Pt = [cx - s.hemHalf, hemY - 6]
  const left = [...s.side, hemL]
  const right = left.map(m)

  const n = s.pleats ?? Math.max(2, Math.round(D.folds * s.fullness))
  const hem: Pt[] = []
  for (let i = 0; i <= 2 * n; i++) {
    const u = i / (2 * n)
    const end = i === 0 || i === 2 * n
    const x = cx + s.hemHalf - 2 * s.hemHalf * u + (end ? 0 : (rand() - 0.5) * (s.hemHalf / n) * 0.25)
    const k = (x - cx) / s.hemHalf
    const front = 10 * (1 - k * k)
    const amp = wave * (0.35 + rand() * 0.75)
    const swing = s.pleats ? (i % 2 ? 3 : -2) : i % 2 ? amp * 0.55 : -amp * 0.35
    hem.push([x, hemY - 6 + front + (end ? 0 : swing)])
  }
  // fluid hems are soft curves, structured ones nearly angular
  const hk = s.pleats ? 0.15 : lerp(1, 0.3, D.t)
  const sideK = lerp(1, 0.8, D.t)
  const d =
    `M ${pt(s.top[0])}${curve(s.top)}` +
    ` L ${pt(right[0])}${curve(right, sideK)}` +
    ` L ${pt(hem[0])}${curve(hem, hk)}` +
    ` L ${pt(hemL)}${curve([...left].reverse(), sideK)} Z`

  const halfAt = (y: number) => cx - xAt(left, y)
  const topAt = (x: number) => {
    for (let i = 0; i < s.top.length - 1; i++) {
      const [x0, y0] = s.top[i]
      const [x1, y1] = s.top[i + 1]
      if (x <= x1) return lerp(y0, y1, (x - x0) / (x1 - x0 || 1))
    }
    return s.top[s.top.length - 1][1]
  }

  const folds: Fold[] = []
  const linesOut: Line[] = []
  if (s.pleats) {
    // pressed pleats: a crisp crease and a lit edge for each, fanning to the hem
    const y0 = s.foldTop
    for (let i = 1; i < 2 * n; i += 2) {
      const [ex, ey] = hem[i]
      const k = (ex - cx) / s.hemHalf
      const sx = cx + k * halfAt(y0) * 0.95
      folds.push({ d: wedge([[sx, y0], [ex, ey - 1]], lerp(10, 6, D.t), 'grow'), kind: 'dark', o: D.depth * 0.9 })
      folds.push({
        d: wedge([[sx + 4, y0], [ex + lerp(9, 7, D.t), hem[i - 1][1] - 2]], lerp(8, 5, D.t)),
        kind: 'light',
        o: 0.22 + D.sheen * 0.4,
      })
      linesOut.push({ d: smooth([[sx, y0], [ex, ey - 1]]), kind: 'crease' })
    }
  } else {
    const spacing = s.hemHalf / n
    for (let i = 1; i < 2 * n; i++) {
      const [ex, ey] = hem[i]
      const dark = i % 2 === 0
      const k = (ex - cx) / s.hemHalf
      const sy = lerp(s.foldTop, hemY, clamp(D.foldStart + (rand() - 0.35) * 0.3, 0, 0.85))
      const sx = cx + k * halfAt(sy) * 0.9
      const mid: Pt = [lerp(sx, ex, 0.55) + (rand() - 0.5) * 10, lerp(sy, ey, 0.55)]
      const w = spacing * (dark ? lerp(1.25, 0.75, D.t) : lerp(0.9, 0.5, D.t))
      folds.push({
        d: wedge([[sx, sy], mid, [ex, ey - 1]], w),
        kind: dark ? 'dark' : 'light',
        o: dark ? D.depth * (0.65 + rand() * 0.5) : 0.18 + D.sheen * 0.55,
      })
    }
  }
  if (s.gathers) {
    for (let i = 0; i < s.gathers; i++) {
      const x = lerp(s.top[0][0] + 10, s.top[s.top.length - 1][0] - 10, (i + 0.5) / s.gathers)
      const y = topAt(x) + 3
      const len = lerp(80, 40, D.t) * (0.6 + rand() * 0.7)
      folds.push({
        d: wedge([[x, y], [x + (x - cx) * 0.06, y + len]], lerp(9, 6, D.t), 'bell'),
        kind: i % 2 ? 'light' : 'dark',
        o: i % 2 ? 0.2 + D.sheen * 0.3 : D.depth * 0.8,
      })
    }
  }
  // a stitched hem, just above the edge
  linesOut.push({ d: smooth(hem.map(([x, y]) => [x, y - 9] as Pt), hk), kind: 'seam' })

  const hipY = lerp(s.top[0][1], hemY, 0.3)
  return piece({
    key: s.key,
    d,
    sway: s.sway,
    edges: [smooth([[left[0][0], left[0][1] - 40], ...left]), smooth([[right[0][0], right[0][1] - 40], ...right])],
    folds,
    lines: linesOut,
    glows: [
      { cx: cx - halfAt(hipY) * 0.55, cy: hipY, rx: 34, ry: 70, o: 0.1 + D.sheen * 0.25 },
      { cx: cx + halfAt(hipY) * 0.55, cy: hipY, rx: 30, ry: 64, o: 0.06 + D.sheen * 0.2 },
    ],
  })
}

type SleeveSpec = {
  /** shoulder seam point at the top of the sleeve */
  top: Pt
  /** where the sleeve meets the side seam */
  armpit: Pt
  endY: number
  /** extra room over the arm, at u = 0 (shoulder) … 1 (end) */
  ease: (u: number) => number
  /** px of cuff band above the end */
  cuff?: number
  gathered?: boolean
}

/** A sleeve built along the arm's centre line, for her right side; the left one is the same spec mirrored. */
function sleeves(L: Landmarks, D: Drape, rand: () => number, s: SleeveSpec): Piece[] {
  const m = mirror(L.cx)
  return (['L', 'R'] as const).map((side) => {
    const arm = side === 'L' ? L.armL : L.armR
    const out = side === 'L' ? -1 : 1
    const top = side === 'L' ? s.top : m(s.top)
    const armpit = side === 'L' ? s.armpit : m(s.armpit)
    const halfPts = arm.pts.map((p, i) => [arm.half[i], p[1]] as Pt)
    const at = (y: number) => xAt(arm.pts, y)
    const half = (y: number) => xAt(halfPts, y)
    const y0 = top[1] + 26
    const N = 8
    const outer: Pt[] = [top, [lerp(top[0], at(y0) + out * (half(y0) + s.ease(0)), 0.75), top[1] + 8]]
    const inner: Pt[] = []
    for (let i = 0; i <= N; i++) {
      const u = i / N
      const y = lerp(y0, s.endY, u)
      const w = half(y) + s.ease(u)
      outer.push([at(y) + out * w, y])
      if (y > armpit[1] + 4) inner.push([at(y) - out * w, y])
    }
    const endO = outer[outer.length - 1]
    const endI = inner[inner.length - 1]
    inner.reverse()
    // the armhole bows into the body, so sleeve and bodice overlap rather than leave a gap
    const hole: Pt[] = [armpit, [lerp(armpit[0], top[0], 0.5) - out * 10, lerp(armpit[1], top[1], 0.5)], top]
    const d = `M ${pt(top)}${curve(outer)} L ${pt(endI)}${curve([...inner, armpit])}${curve(hole)} Z`

    const folds: Fold[] = []
    const lenTotal = s.endY - y0
    // a soft lit streak down the sleeve
    folds.push({
      d: wedge(
        [
          [at(y0 + 30) + out * 4, y0 + 30],
          [at(y0 + lenTotal * 0.5) + out * 6, y0 + lenTotal * 0.5],
          [at(s.endY - 20) + out * 3, s.endY - 20],
        ],
        14,
        'bell',
      ),
      kind: 'light',
      o: 0.08 + D.sheen * 0.3,
    })
    if (s.endY > 620) {
      // bunching at the elbow
      for (let i = 0; i < 3; i++) {
        const y = 560 + i * 22 + rand() * 8
        const w = half(y) + s.ease(0.5)
        folds.push({
          d: wedge(
            [
              [at(y) - out * w * 0.9, y - 10],
              [at(y) + out * w * 0.6, y + 8],
            ],
            lerp(9, 6, D.t),
            'bell',
          ),
          kind: 'dark',
          o: D.depth * 0.8,
        })
      }
    }
    if (s.gathered) {
      for (let i = 0; i < 6; i++) {
        const u = (i + 0.5) / 6
        const a = [lerp(armpit[0], top[0], u) + out * 10 * Math.sin(Math.PI * u), lerp(armpit[1], top[1], u)] as Pt
        folds.push({
          d: wedge([a, [lerp(a[0], at(y0 + 40), 0.4), a[1] + 34]], 8, 'bell'),
          kind: i % 2 ? 'light' : 'dark',
          o: i % 2 ? 0.2 : D.depth * 0.7,
        })
      }
    }
    const linesOut: Line[] = [{ d: smooth(hole), kind: 'seam' }]
    if (s.cuff) {
      const y = s.endY - s.cuff
      const w = half(y) + s.ease(1)
      linesOut.push({ d: smooth([[at(y) + out * w, y], [at(y) - out * w, y + 2]]), kind: 'seam' })
    }
    return piece({
      key: `sleeve${side}`,
      d,
      layer: 'sleeve',
      edges: [smooth(outer.slice(2)), smooth(inner)],
      edgeWidth: 22,
      folds,
      lines: linesOut,
      glows: [],
    })
  })
}

const bust = (L: Landmarks, D: Drape): Glow[] => [
  { cx: L.cx - 52, cy: L.bust.y - 4, rx: 30, ry: 24, o: 0.12 + D.sheen * 0.3 },
  { cx: L.cx + 54, cy: L.bust.y - 4, rx: 28, ry: 22, o: 0.08 + D.sheen * 0.25 },
]

/** A closed body outline from the centre-left of the neckline round to the hem, mirrored to make both halves. */
function symmetric(cx: number, neck: Pt[], rightSide: Pt[], hem: Pt[]) {
  const m = mirror(cx)
  const leftSide = rightSide.map(m).reverse()
  return {
    d: outline([neck, rightSide, hem, leftSide]),
    edges: [
      smooth([...rightSide.slice(1), [rightSide[rightSide.length - 1][0], rightSide[rightSide.length - 1][1] + 40]]),
      smooth([[leftSide[0][0], leftSide[0][1] + 40], ...leftSide.slice(0, -1)]),
    ],
  }
}

/** Soft vertical folds hanging from `from` to `to` heights, spread across a half-width. */
function hangingFolds(cx: number, D: Drape, rand: () => number, y0: number, y1: number, half: number, count: number) {
  const out: Fold[] = []
  for (let i = 0; i < count; i++) {
    const u = (i + 0.5) / count
    const x = cx - half + 2 * half * u + (rand() - 0.5) * 12
    const dark = i % 2 === 0
    out.push({
      d: wedge(
        [
          [x, y0 + rand() * 30],
          [x + (rand() - 0.5) * 10, lerp(y0, y1, 0.6)],
          [x + (x - cx) * 0.05, y1],
        ],
        dark ? lerp(16, 10, D.t) : lerp(12, 8, D.t),
        'bell',
      ),
      kind: dark ? 'dark' : 'light',
      o: dark ? D.depth * 0.6 : 0.12 + D.sheen * 0.4,
    })
  }
  return out
}

/* ───────────────────────── womenswear ───────────────────────── */

const W: GarmentDef[] = [
  {
    id: 'base',
    name: 'Base outfit',
    model: 'woman',
    covers: 'both',
    length: 'mini',
    ease: 2,
    uses: ['bust', 'underbust', 'highHip', 'hip', 'miniHem'],
    tags: ['fitted', 'everyday'],
    match: ['basics', 'innerwear'],
    texture: 0.85,
    icon: 'M16 10h16v7H16z M17 22h14l2.5 14h-19z',
    build: (L, D, seed) => {
      const rand = rng(seed)
      const b = L.bandeau
      const cx = L.cx
      const band = piece({
        key: 'bandeau',
        d: outline([
          [
            [b.l - 3, b.topSide],
            [cx, b.top - 2],
            [b.r + 3, b.topSide],
          ],
          [
            [b.r, b.bottomSide + 3],
            [cx, b.bottom + 3],
            [b.l, b.bottomSide + 3],
          ],
        ]),
        edges: [
          smooth([
            [b.l - 3, b.topSide],
            [b.l, b.bottomSide + 3],
          ]),
          smooth([
            [b.r + 3, b.topSide],
            [b.r, b.bottomSide + 3],
          ]),
        ],
        lines: [
          { d: smooth([[452, 364], [455, 400], [457, 452]]), kind: 'seam' },
          { d: smooth([[566, 364], [563, 400], [561, 452]]), kind: 'seam' },
        ],
        glows: bust(L, D),
      })
      const mini = skirt(L, D, rand, {
        key: 'mini',
        top: [
          [400, 574],
          [cx, 565],
          [616, 571],
        ],
        side: [
          [400, 574],
          [386, 630],
          [372, 700],
        ],
        hemY: 811,
        hemHalf: 144,
        fullness: 0.3,
        foldTop: 640,
        dropScale: 0,
        waveScale: 0.2,
      })
      mini.lines.push({ d: smooth([[402, 596], [cx, 590], [614, 594]]), kind: 'seam' })
      return [band, mini]
    },
  },
  {
    id: 'slip-dress',
    name: 'Slip dress',
    model: 'woman',
    covers: 'both',
    length: 'mid-calf',
    ease: 6,
    uses: ['strapL', 'strapR', 'bust', 'waist', 'hip', 'midCalf'],
    tags: ['fluid', 'glossy'],
    match: ['slip dress', 'slip'],
    texture: 0.75,
    icon: 'M19 5v8 M29 5v8 M17.5 13h13l1 9-1.5 21h-12L16.5 22z',
    build: (L, D, seed) => {
      const rand = rng(seed)
      const cx = L.cx
      const hemHalf = 146 + 36 * D.flare
      const body = symmetric(
        cx,
        [
          [399, 358],
          [452, 349],
          [cx, 356],
          [564, 349],
          [617, 358],
        ],
        [
          [617, 358],
          [619, 414],
          [607, 458],
          [598, 526],
          [613, 572],
          [641, 640],
          [655, 708],
        ],
        [
          [655, 708],
          [361, 708],
        ],
      )
      const bodice = piece({
        key: 'bodice',
        ...body,
        glows: [...bust(L, D), { cx: cx, cy: 530, rx: 40, ry: 50, o: 0.05 + D.sheen * 0.2 }],
        folds: [
          // a soft cowl under the neckline
          {
            d: wedge([[462, 362], [cx, 386], [554, 362]], 9, 'bell'),
            kind: 'dark',
            o: D.depth * 0.6,
          },
          { d: wedge([[470, 372], [cx, 398], [546, 372]], 7, 'bell'), kind: 'light', o: 0.2 + D.sheen * 0.4 },
          ...hangingFolds(cx, D, rand, 470, 700, 70, 3),
        ],
      })
      const lower = skirt(L, D, rand, {
        key: 'skirt',
        top: [
          [361, 700],
          [cx, 700],
          [655, 700],
        ],
        side: [
          [361, 700],
          [362, 803],
          [cx - lerp(150, hemHalf, 0.55), 970],
        ],
        hemY: L.midCalf.y,
        hemHalf,
        fullness: 0.9,
        foldTop: 720,
        sway: true,
      })
      return [...straps(L, 418, 352, 6), bodice, lower]
    },
  },
  {
    id: 'maxi-dress',
    name: 'Flowy maxi dress',
    model: 'woman',
    covers: 'both',
    length: 'ankle',
    ease: 40,
    uses: ['strapL', 'strapR', 'bust', 'underbust', 'hip', 'ankle'],
    tags: ['fluid', 'yardage'],
    match: ['maxi', 'dress', 'saree'],
    unless: ['slip'],
    texture: 0.9,
    icon: 'M18 5v6 M30 5v6 M17 11h14v6l7 26H10l7-26z',
    build: (L, D, seed) => {
      const rand = rng(seed)
      const cx = L.cx
      const hemHalf = 170 + 105 * D.flare
      const bodice = piece({
        key: 'bodice',
        d: outline([
          [
            [398, 350],
            [cx, 355],
            [618, 350],
          ],
          [
            [618, 350],
            [618, 414],
            [609, 470],
          ],
          [
            [609, 470],
            [cx, 476],
            [407, 470],
          ],
          [
            [407, 470],
            [398, 414],
            [398, 350],
          ],
        ]),
        edges: [
          smooth([
            [618, 350],
            [618, 414],
            [609, 470],
          ]),
          smooth([
            [398, 350],
            [398, 414],
            [407, 470],
          ]),
        ],
        // shirred bodice
        lines: [376, 396, 416, 436, 456].map((y) => ({
          d: smooth([
            [400, y],
            [cx, y + 3],
            [616, y],
          ]),
          kind: 'seam' as const,
        })),
        glows: bust(L, D),
      })
      const lower = skirt(L, D, rand, {
        key: 'skirt',
        top: [
          [405, 464],
          [cx, 470],
          [611, 464],
        ],
        side: [
          [405, 464],
          [394, 526],
          [370, 620],
          [352, 720],
          [cx - lerp(170, hemHalf, 0.65), 1050],
        ],
        hemY: L.floor,
        hemHalf,
        fullness: 1.3,
        foldTop: 480,
        gathers: 16,
        sway: true,
      })
      return [...straps(L, 428, 344, 22), bodice, lower]
    },
  },
  {
    id: 'aline-dress',
    name: 'Short A-line dress',
    model: 'woman',
    covers: 'both',
    length: 'above the knee',
    ease: 24,
    uses: ['strapL', 'strapR', 'bust', 'waist', 'hip', 'midThigh'],
    tags: ['everyday', 'structured'],
    match: ['a-line', 'dress'],
    unless: ['slip', 'maxi'],
    texture: 1,
    icon: 'M19 6v6 M29 6v6 M18 12h12v9l7 16H11l7-16z',
    build: (L, D, seed) => {
      const rand = rng(seed)
      const cx = L.cx
      const hemY = 905
      const hemHalf = 165 + 75 * D.flare
      const sideX = (y: number) => lerp(417, cx - hemHalf, (y - 524) / (hemY - 524))
      const body = symmetric(
        cx,
        [
          [400, 352],
          [cx, 352],
          [616, 352],
        ],
        [
          [616, 352],
          [619, 414],
          [606, 458],
          [597, 532],
        ],
        [
          [597, 532],
          [cx, 535],
          [419, 532],
        ],
      )
      const bodice = piece({
        key: 'bodice',
        ...body,
        lines: [
          { d: smooth([[455, 380], [452, 440], [458, 530]]), kind: 'seam' },
          { d: smooth([[561, 380], [564, 440], [558, 530]]), kind: 'seam' },
        ],
        glows: bust(L, D),
      })
      const lower = skirt(L, D, rand, {
        key: 'skirt',
        top: [
          [417, 524],
          [cx, 528],
          [599, 524],
        ],
        side: [
          [417, 524],
          [Math.min(398, sideX(600)), 600],
          [Math.min(366, sideX(700)), 700],
          [Math.min(356, sideX(803)), 803],
        ],
        hemY,
        hemHalf,
        fullness: 1,
        foldTop: 540,
        gathers: 12,
        sway: true,
      })
      lower.lines.push({ d: smooth([[417, 528], [cx, 532], [599, 528]]), kind: 'seam' })
      return [...straps(L, 432, 346, 30), bodice, lower]
    },
  },
  {
    id: 'tank-skirt',
    name: 'Tank top + skirt',
    model: 'woman',
    covers: 'both',
    length: 'below the knee',
    ease: 12,
    uses: ['strapL', 'strapR', 'bust', 'waist', 'hip', 'knee'],
    tags: ['everyday'],
    match: ['tank', 'top', 'skirt', 'basics', 'loungewear'],
    unless: ['crop'],
    texture: 0.9,
    icon: 'M19 4v6 M29 4v6 M18 10h12l1 10H17z M17 22h14l3 20H14z',
    build: (L, D, seed) => {
      const rand = rng(seed)
      const cx = L.cx
      const hemHalf = 150 + 50 * D.flare
      const tank = piece({
        key: 'tank',
        ...symmetric(
          cx,
          [
            [401, 352],
            [cx, 357],
            [615, 352],
          ],
          [
            [615, 352],
            [619, 414],
            [611, 470],
            [604, 548],
          ],
          [
            [604, 548],
            [412, 548],
          ],
        ),
        glows: bust(L, D),
        folds: hangingFolds(cx, D, rand, 450, 545, 80, 4),
      })
      const lower = skirt(L, D, rand, {
        key: 'skirt',
        top: [
          [415, 532],
          [cx, 537],
          [601, 532],
        ],
        side: [
          [415, 532],
          [402, 572],
          [369, 700],
          [362, 803],
        ],
        hemY: 1060,
        hemHalf,
        fullness: 0.9,
        foldTop: 640,
        sway: true,
      })
      lower.lines.push({ d: smooth([[413, 556], [cx, 561], [603, 556]]), kind: 'seam' })
      return [...straps(L, 436, 346, 32), tank, lower]
    },
  },
  {
    id: 'blouse',
    name: 'Blouse',
    model: 'woman',
    covers: 'top',
    length: 'hip',
    ease: 18,
    uses: ['neck', 'shoulderL', 'shoulderR', 'armL', 'armR', 'bust', 'waist', 'hip'],
    tags: ['fluid', 'everyday'],
    match: ['blouse'],
    texture: 0.85,
    icon: 'M20 8c2 2 6 2 8 0l6 3 4 7-5 3-2-3v15H17V18l-2 3-5-3 4-7z',
    build: (L, D, seed) => {
      const rand = rng(seed)
      const cx = L.cx
      const flare = 6 * D.flare
      const body = symmetric(
        cx,
        [
          [466, 288],
          [cx, 306],
          [550, 288],
        ],
        [
          [550, 288],
          [586, 290],
          [616, 296],
          [640, 306],
          [652, 322],
          [642, 352],
          [620, 400],
          [618, 450],
          [612, 510],
          [616, 562],
          [630, 620],
          [646 + flare, 672],
        ],
        [
          [646 + flare, 672],
          [cx, 680],
          [370 - flare, 672],
        ],
      )
      const blouse = piece({
        key: 'body',
        ...body,
        glows: bust(L, D),
        folds: [
          ...hangingFolds(cx, D, rand, 430, 670, 95, 5),
          // blousing just under the bust
          ...[0, 1, 2].map((i) => ({
            d: wedge(
              [
                [430 + i * 50, 488 + rand() * 10],
                [470 + i * 50, 500 + rand() * 10],
              ],
              8,
              'bell' as const,
            ),
            kind: 'dark' as const,
            o: D.depth * 0.45,
          })),
        ],
      })
      const arms = sleeves(L, D, rand, {
top: [380, 304],
        armpit: [404, 394],
        endY: 448,
        ease: (u) => 3 + 13 * Math.sin(Math.PI * Math.min(1, u * 1.05)) * lerp(1, 0.75, D.t),
        cuff: 12,
        gathered: true,
      })
      return [blouse, ...arms]
    },
  },
  {
    id: 'shirt',
    name: 'Shirt',
    model: 'woman',
    covers: 'top',
    length: 'hip',
    ease: 22,
    uses: ['neck', 'shoulderL', 'shoulderR', 'armL', 'armR', 'bust', 'hip'],
    tags: ['everyday', 'structured'],
    match: ['shirt'],
    texture: 1,
    icon: 'M20 7l4 5 4-5 7 3 3 25h-5l-2-18v24H17V17l-2 18h-5l3-25z M24 12v29',
    build: (L, D, seed) => {
      const rand = rng(seed)
      const cx = L.cx
      const m = mirror(cx)
      const body = symmetric(
        cx,
        [
          [466, 280],
          [cx, 296],
          [550, 280],
        ],
        [
          [550, 280],
          [586, 288],
          [616, 295],
          [644, 303],
          [664, 316],
          [674, 332],
          [668, 362],
          [628, 402],
          [624, 470],
          [627, 540],
          [641, 620],
          [655, 700],
        ],
        [
          [657, 706],
          [622, 716],
          [566, 734],
          [cx, 742],
          [450, 734],
          [394, 716],
          [359, 706],
        ],
      )
      const shirt = piece({
        key: 'body',
        ...body,
        glows: bust(L, D),
        folds: hangingFolds(cx, D, rand, 430, 730, 100, 6),
        lines: [
          { d: smooth([[500, 298], [500, 740]]), kind: 'edge' },
          { d: smooth([[516, 298], [516, 740]]), kind: 'seam' },
          // chest pocket
          {
            d: `M 430 392 L 472 392 L 472 436 L 451 442 L 430 436 Z`,
            kind: 'seam',
          },
        ],
        buttons: [330, 392, 454, 516, 578, 640, 702].map((y) => [cx, y] as Pt),
      })
      const leaf: Pt[] = [
        [468, 274],
        [452, 300],
        [440, 332],
        [488, 322],
        [cx, 300],
      ]
      const collar = [
        piece({
          key: 'stand',
          d: outline([
            [
              [468, 262],
              [cx, 268],
              [548, 262],
            ],
            [
              [552, 284],
              [cx, 298],
              [464, 284],
            ],
          ]),
          shade: 0.1,
        }),
        ...(['L', 'R'] as const).map((s) => {
          const p = s === 'L' ? leaf : leaf.map(m)
          return piece({
            key: `collar${s}`,
            d: `M ${pt(p[0])}${curve(p.slice(0, 3))} L ${pt(p[3])} L ${pt(p[4])} Z`,
            edges: [smooth([p[2], p[3]])],
            lines: [{ d: smooth([p[0], p[1], p[2]]), kind: 'edge' }],
          })
        }),
      ]
      const arms = sleeves(L, D, rand, {
top: [370, 310],
        armpit: [404, 398],
        endY: 790,
        ease: (u) => lerp(12, 6, u),
        cuff: 26,
      })
      return [shirt, ...collar, ...arms]
    },
  },
  {
    id: 'crop-top',
    name: 'Crop top',
    model: 'woman',
    covers: 'top',
    length: 'underbust',
    ease: 3,
    uses: ['neck', 'bust', 'underbust'],
    tags: ['fitted', 'everyday'],
    match: ['crop', 'top', 'basics', 'innerwear'],
    unless: ['tank'],
    texture: 0.8,
    icon: 'M20 9c2 2 6 2 8 0l3 2-1 6v6H18v-6l-1-6z',
    build: (L, D) => {
      const cx = L.cx
      const top = piece({
        key: 'body',
        ...symmetric(
          cx,
          [
            [468, 284],
            [cx, 300],
            [548, 284],
          ],
          [
            [548, 284],
            [590, 296],
            [626, 308],
            [621, 350],
            [620, 396],
            [620, 420],
            [610, 460],
            [607, 492],
          ],
          [
            [607, 492],
            [cx, 497],
            [409, 492],
          ],
        ),
        glows: bust(L, D),
        lines: [{ d: smooth([[409, 482], [cx, 487], [607, 482]]), kind: 'seam' }],
      })
      return [top]
    },
  },
  {
    id: 'pleated-skirt',
    name: 'Pleated skirt',
    model: 'woman',
    covers: 'bottom',
    length: 'midi',
    ease: 30,
    uses: ['waist', 'hip', 'knee'],
    tags: ['structured', 'everyday'],
    match: ['skirt', 'pleat'],
    texture: 0.95,
    icon: 'M17 9h14l5 30H12z M20 13l-3 26 M24 13v26 M28 13l3 26',
    build: (L, D, seed) => {
      const rand = rng(seed)
      const cx = L.cx
      const s = skirt(L, D, rand, {
        key: 'skirt',
        top: [
          [416, 524],
          [cx, 528],
          [600, 524],
        ],
        side: [
          [416, 524],
          [403, 572],
          [368, 700],
          [356, 803],
        ],
        hemY: 1080,
        hemHalf: 160 + 70 * D.flare,
        fullness: 1,
        foldTop: 552,
        pleats: 9,
        sway: true,
      })
      s.lines.push({ d: smooth([[414, 548], [cx, 552], [602, 548]]), kind: 'seam' })
      return [s]
    },
  },
  {
    id: 'wide-trousers',
    name: 'Wide-leg trousers',
    model: 'woman',
    covers: 'bottom',
    length: 'floor',
    ease: 60,
    uses: ['waist', 'hip', 'crotch', 'knee', 'ankle'],
    tags: ['fluid', 'yardage'],
    match: ['trouser', 'pants'],
    texture: 0.95,
    icon: 'M17 7h14l4 34h-9l-2-22-2 22h-9z',
    build: (L, D, seed) => {
      const rand = rng(seed)
      const cx = L.cx
      const m = mirror(cx)
      const hy = 1412 + D.drop * 0.5
      const outer = 166 + 40 * D.flare
      const sideL: Pt[] = [
        [417, 522],
        [403, 572],
        [369, 700],
        [cx - lerp(150, outer, 0.6), 1050],
        [cx - outer, hy],
      ]
      const sideR = sideL.map(m)
      const hemL: Pt[] = [
        [cx - 8, hy],
        [cx - outer / 2, hy + 8],
        [cx - outer, hy],
      ]
      const hemR = hemL.map(m).reverse()
      const d =
        `M ${pt(sideL[0])}${curve([sideL[0], [cx, 526], sideR[0]])}` +
        `${curve(sideR)} L ${pt(hemR[0])}${curve(hemR)}` +
        ` L ${pt([cx + 8, hy])}${curve([
          [cx + 8, hy],
          [cx + 2, 1000],
          [cx + 2, 850],
          [cx, 836],
        ])}${curve([
          [cx, 836],
          [cx - 2, 850],
          [cx - 3, 1000],
          [cx - 8, hy],
        ])} L ${pt(hemL[0])}${curve(hemL)}${curve([...sideL].reverse())} Z`
      const folds: Fold[] = []
      for (const s of [-1, 1]) {
        const n = Math.max(2, Math.round(D.folds * 0.45))
        for (let i = 0; i < n; i++) {
          const u = (i + 0.5) / n
          const x0 = cx + s * lerp(30, 120, u)
          const x1 = cx + s * lerp(20, outer - 14, u)
          const dark = i % 2 === 0
          folds.push({
            d: wedge(
              [
                [x0, lerp(720, 900, D.foldStart + rand() * 0.2)],
                [lerp(x0, x1, 0.5) + (rand() - 0.5) * 10, 1100],
                [x1, hy - 4],
              ],
              lerp(26, 14, D.t),
            ),
            kind: dark ? 'dark' : 'light',
            o: dark ? D.depth * 0.7 : 0.15 + D.sheen * 0.45,
          })
        }
      }
      const trousers = piece({
        key: 'trousers',
        d,
        sway: true,
        edges: [smooth(sideL), smooth(sideR)],
        folds,
        glows: [
          { cx: cx - 80, cy: 640, rx: 34, ry: 60, o: 0.1 + D.sheen * 0.25 },
          { cx: cx + 80, cy: 640, rx: 30, ry: 56, o: 0.08 + D.sheen * 0.2 },
          { cx: cx - 60, cy: 990, rx: 22, ry: 50, o: 0.08 + D.sheen * 0.2 },
        ],
        lines: [
          { d: smooth([[415, 546], [cx, 550], [601, 546]]), kind: 'seam' },
          { d: smooth([[518, 552], [518, 680], [cx + 2, 712]]), kind: 'seam' },
          { d: smooth([[428, 552], [400, 620]]), kind: 'seam' },
          { d: smooth([m([428, 552]), m([400, 620])]), kind: 'seam' },
          // pressed creases, crisper on structured cloth
          { d: smooth([[cx - 62, 560], [cx - 72, 900], [cx - outer / 2 - 4, hy - 6]]), kind: 'crease' },
          { d: smooth([[cx + 62, 560], [cx + 72, 900], [cx + outer / 2 + 4, hy - 6]]), kind: 'crease' },
        ],
      })
      return [trousers]
    },
  },
  {
    id: 'shorts',
    name: 'Shorts',
    model: 'woman',
    covers: 'bottom',
    length: 'mid-thigh',
    ease: 18,
    uses: ['waist', 'hip', 'crotch', 'midThigh'],
    tags: ['everyday'],
    match: ['shorts', 'basics'],
    texture: 0.95,
    icon: 'M17 10h14l3 18h-8l-2-8-2 8h-8z',
    build: (L, D, seed) => {
      const rand = rng(seed)
      const cx = L.cx
      const m = mirror(cx)
      const o = 156 + 12 * D.flare
      const hy = 884
      const sideL: Pt[] = [
        [418, 530],
        [403, 572],
        [368, 700],
        [cx - o, hy],
      ]
      const sideR = sideL.map(m)
      const d =
        `M ${pt(sideL[0])}${curve([sideL[0], [cx, 534], sideR[0]])}${curve(sideR)}` +
        ` L ${pt([cx + o, hy])}${curve([
          [cx + o, hy],
          [cx + o / 2, hy + 6],
          [cx + 2, hy - 2],
        ])}` +
        ` L ${pt([cx, 838])} L ${pt([cx - 4, hy - 2])}${curve([
          [cx - 4, hy - 2],
          [cx - o / 2, hy + 6],
          [cx - o, hy],
        ])}${curve([...sideL].reverse())} Z`
      return [
        piece({
          key: 'shorts',
          d,
          sway: true,
          edges: [smooth(sideL), smooth(sideR)],
          folds: [
            ...hangingFolds(cx - 70, D, rand, 700, hy - 6, 60, 3),
            ...hangingFolds(cx + 70, D, rand, 700, hy - 6, 60, 3),
          ],
          glows: [
            { cx: cx - 80, cy: 660, rx: 34, ry: 60, o: 0.1 + D.sheen * 0.25 },
            { cx: cx + 80, cy: 660, rx: 30, ry: 56, o: 0.08 + D.sheen * 0.2 },
          ],
          lines: [
            { d: smooth([[416, 552], [cx, 556], [600, 552]]), kind: 'seam' },
            { d: smooth([[518, 558], [518, 690], [cx + 2, 720]]), kind: 'seam' },
            { d: smooth([[cx - o + 3, hy - 18], [cx - o / 2, hy - 12], [cx - 6, hy - 20]]), kind: 'seam' },
            { d: smooth([[cx + o - 3, hy - 18], [cx + o / 2, hy - 12], [cx + 6, hy - 20]]), kind: 'seam' },
          ],
        }),
      ]
    },
  },
  {
    id: 'jacket',
    name: 'Jacket',
    model: 'woman',
    covers: 'top',
    length: 'hip',
    ease: 26,
    uses: ['neck', 'shoulderL', 'shoulderR', 'armL', 'armR', 'bust', 'waist', 'hip'],
    tags: ['structured', 'tailored'],
    match: ['jacket', 'layers', 'blazer'],
    texture: 1.25,
    icon: 'M19 6l5 14 5-14 7 3 3 27h-5l-1-18v22H15V18l-1 18H9l3-27z M24 20v22',
    build: (L, D, seed) => {
      const rand = rng(seed)
      const cx = L.cx
      const m = mirror(cx)
const shoulder: Pt[] = [
        [550, 276],
        [590, 284],
        [630, 292],
        [684, 316],
      ]
const side: Pt[] = [
        [684, 316],
        [684, 360],
        [640, 404],
        [634, 500],
        [641, 600],
        [652, 700],
        [656, 744],
      ]
      const hem: Pt[] = [
        [656, 744],
        [cx, 750],
        [360, 744],
      ]
      const vL: Pt[] = [
        [466, 276],
        [482, 360],
        [cx - 2, 452],
      ]
      const vR = vL.map(m).reverse()
      const body = piece({
        key: 'body',
        d: outline([vR, shoulder, side, hem, side.map(m).reverse(), shoulder.map(m).reverse(), vL]),
        edges: [smooth(side.slice(1)), smooth(side.slice(1).map(m))],
        glows: bust(L, D),
        folds: hangingFolds(cx, D, rand, 520, 740, 100, 4),
        lines: [
          { d: smooth([[cx + 8, 452], [cx + 8, 748]]), kind: 'edge' },
          { d: smooth([[398, 646], [460, 650]]), kind: 'edge' },
          { d: smooth([m([398, 646]), m([460, 650])]), kind: 'edge' },
          { d: smooth([[546, 424], [592, 418]]), kind: 'edge' },
          { d: smooth([[452, 470], [450, 560], [446, 640]]), kind: 'seam' },
          { d: smooth([m([452, 470]), m([450, 560]), m([446, 640])]), kind: 'seam' },
        ],
        buttons: [
          [cx + 18, 520],
          [cx + 18, 600],
        ],
      })
      const lapel: Pt[] = [
        [466, 276],
        [450, 304],
        [460, 312],
        [446, 330],
        [cx - 2, 452],
        [482, 360],
      ]
      const lapels = (['L', 'R'] as const).map((s) => {
        const p = s === 'L' ? lapel : lapel.map(m)
        return piece({
          key: `lapel${s}`,
          d: `M ${pt(p[0])}${lines(p)} Z`,
          edgeWidth: 14,
          edges: [smooth([p[3], p[4]])],
          lines: [{ d: smooth([p[0], p[5], p[4]]), kind: 'edge' }],
          shade: 0.03,
        })
      })
      const arms = sleeves(L, D, rand, {
top: [346, 312],
        armpit: [400, 400],
        endY: 792,
        ease: (u) => lerp(16, 9, u),
        cuff: 0,
      })
      return [body, ...lapels, ...arms]
    },
  },
  {
    id: 'kurta',
    name: 'Kurta',
    model: 'woman',
    covers: 'both',
    length: 'knee',
    ease: 24,
    uses: ['neck', 'shoulderL', 'shoulderR', 'armL', 'armR', 'bust', 'hip', 'knee'],
    tags: ['everyday', 'yardage'],
    match: ['kurta', 'tunic'],
    texture: 1,
    icon: 'M21 6h6l1 3 7 3 3 14h-5l-1-7 2 24H13l2-24-1 7H9l3-14 7-3z M24 9v8',
    build: (L, D, seed) => {
      const rand = rng(seed)
      const cx = L.cx
const hemHalf = 158 + 14 * D.flare
      const upper = piece({
        key: 'body',
        ...symmetric(
          cx,
          [
            [466, 280],
            [cx, 292],
            [550, 280],
          ],
          [
            [550, 280],
            [586, 288],
            [616, 295],
            [644, 303],
            [664, 316],
            [674, 332],
            [668, 362],
            [630, 404],
            [626, 480],
            [631, 560],
            [648, 660],
            [663, 800],
          ],
          [
            [663, 800],
            [353, 800],
          ],
        ),
        glows: bust(L, D),
        folds: hangingFolds(cx, D, rand, 460, 800, 110, 5),
        lines: [
          { d: smooth([[500, 292], [500, 420]]), kind: 'edge' },
          { d: smooth([[516, 292], [516, 420]]), kind: 'seam' },
          { d: smooth([[500, 420], [516, 420]]), kind: 'seam' },
        ],
        buttons: [322, 356, 390].map((y) => [cx, y] as Pt),
      })
      const lower = skirt(L, D, rand, {
        key: 'lower',
        top: [
          [353, 790],
          [cx, 790],
          [663, 790],
        ],
        side: [[353, 790]],
        hemY: 1018,
        hemHalf,
fullness: 0.35,
        waveScale: 0.3,
        foldTop: 800,
        sway: true,
      })
      // side slits
      lower.lines.push(
        { d: smooth([[cx - hemHalf + 6, 1010], [cx - hemHalf * 0.98 + 2, 880]]), kind: 'edge' },
        { d: smooth([[cx + hemHalf - 6, 1010], [cx + hemHalf * 0.98 - 2, 880]]), kind: 'edge' },
      )
      const collar = piece({
        key: 'collar',
        d: outline([
          [
            [468, 262],
            [cx, 268],
            [548, 262],
          ],
          [
            [552, 284],
            [cx, 294],
            [464, 284],
          ],
        ]),
        shade: 0.06,
        lines: [{ d: smooth([[cx - 2, 268], [cx - 2, 292]]), kind: 'edge' }],
      })
      const arms = sleeves(L, D, rand, {
top: [370, 310],
        armpit: [404, 398],
        endY: 690,
        ease: (u) => lerp(14, 11, u),
        cuff: 0,
      })
      return [upper, lower, collar, ...arms]
    },
  },
]

/* ───────────────────────── menswear (listed until the model exists) ───────────────────────── */

const M = (
  id: string,
  name: string,
  covers: GarmentDef['covers'],
  tags: GarmentTag[],
  match: string[],
  icon: string,
): GarmentDef => ({
  id: `m-${id}`,
  name,
  model: 'man',
  covers,
  length: '',
  ease: 0,
  uses: [],
  tags,
  match,
  texture: 1,
  icon,
})

const MEN: GarmentDef[] = [
  M('tshirt', 'T-shirt', 'top', ['everyday'], ['t-shirt', 'tee', 'basics'], 'M18 8c2 3 10 3 12 0l8 4-3 7-4-2v23H17V17l-4 2-3-7z'),
  M('tank', 'Tank', 'top', ['everyday'], ['tank', 'basics'], 'M19 6c1 6 9 6 10 0l3 2v32H16V8z'),
  M('shirt', 'Shirt', 'top', ['everyday', 'structured'], ['shirt'], 'M20 7l4 5 4-5 7 3 3 25h-5l-2-18v24H17V17l-2 18h-5l3-25z M24 12v29'),
  M('overshirt', 'Overshirt', 'top', ['structured'], ['overshirt', 'shirt', 'layers', 'jacket'], 'M19 6l5 5 5-5 8 3 3 27h-6l-1-18v22H15V18l-1 18H8l3-27z M24 11v31 M17 18h5v5h-5z M26 18h5v5h-5z'),
  M('kurta', 'Kurta', 'both', ['everyday', 'yardage'], ['kurta', 'tunic'], 'M21 6h6l1 3 7 3 3 14h-5l-1-7 2 24H13l2-24-1 7H9l3-14 7-3z M24 9v8'),
  M('trousers', 'Trousers', 'bottom', ['tailored', 'yardage'], ['trouser', 'pants'], 'M17 7h14l3 34h-8l-2-22-2 22h-8z'),
  M('shorts', 'Shorts', 'bottom', ['everyday'], ['shorts'], 'M17 10h14l3 18h-8l-2-8-2 8h-8z'),
  M('jacket', 'Jacket', 'top', ['structured', 'tailored'], ['jacket', 'layers'], 'M19 6l5 14 5-14 7 3 3 27h-5l-1-18v22H15V18l-1 18H9l3-27z M24 20v22'),
]

export const GARMENTS: GarmentDef[] = [...W, ...MEN]
export const garmentById = (id: string | null | undefined) => GARMENTS.find((g) => g.id === id)
export const garmentsFor = (model: ModelId) => GARMENTS.filter((g) => g.model === model)
