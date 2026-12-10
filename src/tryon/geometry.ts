// Small path helpers for the drawn garments.

import type { Pt } from './landmarks'

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
const r = (n: number) => Math.round(n * 10) / 10
export const pt = (p: Pt) => `${r(p[0])} ${r(p[1])}`

/** Cubic segments through `pts` (Catmull-Rom), starting at pts[0]; no leading M. */
export function curve(pts: readonly Pt[], k = 1) {
  let d = ''
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = pts[i + 2] ?? p2
    const c1: Pt = [p1[0] + ((p2[0] - p0[0]) / 6) * k, p1[1] + ((p2[1] - p0[1]) / 6) * k]
    const c2: Pt = [p2[0] - ((p3[0] - p1[0]) / 6) * k, p2[1] - ((p3[1] - p1[1]) / 6) * k]
    d += ` C ${pt(c1)} ${pt(c2)} ${pt(p2)}`
  }
  return d
}

/** Straight segments through `pts`, starting at pts[0]; no leading M. */
export const lines = (pts: readonly Pt[]) =>
  pts
    .slice(1)
    .map((p) => ` L ${pt(p)}`)
    .join('')

/** An open smooth path. */
export const smooth = (pts: readonly Pt[], k = 1) => `M ${pt(pts[0])}${curve(pts, k)}`

/** A closed outline from runs of points; each run is smooth, the joins between runs are corners. */
export function outline(runs: readonly (readonly Pt[])[], k = 1) {
  let d = `M ${pt(runs[0][0])}`
  runs.forEach((run, i) => {
    if (i > 0) d += ` L ${pt(run[0])}`
    d += run.length > 2 ? curve(run, k) : lines(run)
  })
  return `${d} Z`
}

/** Mirror a point (or run) across the body's centre line. */
export const mirror = (cx: number) => (p: Pt): Pt => [2 * cx - p[0], p[1]]

/**
 * A fold as a tapered sliver around a centre line: no width at the start,
 * widest at the end ('grow'), or widest in the middle ('bell').
 */
export function wedge(centre: readonly Pt[], width: number, shape: 'grow' | 'bell' = 'grow') {
  const n = 8
  const samples: Pt[] = []
  for (let i = 0; i <= n; i++) samples.push(along(centre, i / n))
  const left: Pt[] = []
  const right: Pt[] = []
  samples.forEach((p, i) => {
    const t = i / n
    const a = samples[Math.max(0, i - 1)]
    const b = samples[Math.min(n, i + 1)]
    const dx = b[0] - a[0]
    const dy = b[1] - a[1]
    const len = Math.hypot(dx, dy) || 1
    const w = (width / 2) * (shape === 'grow' ? Math.pow(t, 0.7) : Math.sin(Math.PI * t))
    left.push([p[0] - (dy / len) * w, p[1] + (dx / len) * w])
    right.push([p[0] + (dy / len) * w, p[1] - (dx / len) * w])
  })
  return `M ${pt(left[0])}${curve(left)} L ${pt(right[n])}${curve(right.reverse())} Z`
}

/** Point at fraction t along a polyline smoothed through its points (piecewise linear is enough here). */
export function along(pts: readonly Pt[], t: number): Pt {
  if (pts.length === 1) return pts[0]
  const seg = []
  let total = 0
  for (let i = 0; i < pts.length - 1; i++) {
    const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1])
    seg.push(l)
    total += l
  }
  let d = t * total
  for (let i = 0; i < seg.length; i++) {
    if (d <= seg[i] || i === seg.length - 1) {
      const u = seg[i] ? clamp(d / seg[i]) : 0
      return [lerp(pts[i][0], pts[i + 1][0], u), lerp(pts[i][1], pts[i + 1][1], u)]
    }
    d -= seg[i]
  }
  return pts[pts.length - 1]
}

/** x on a y-monotonic polyline at height y (clamped to its ends). */
export function xAt(pts: readonly Pt[], y: number) {
  if (y <= pts[0][1]) return pts[0][0]
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i]
    const [x1, y1] = pts[i + 1]
    if (y <= y1) return lerp(x0, x1, (y - y0) / (y1 - y0 || 1))
  }
  return pts[pts.length - 1][0]
}

/** Seeded random numbers, so a fabric's folds are the same every time it's shown. */
export function rng(seedText: string) {
  let h = 1779033703 ^ seedText.length
  for (let i = 0; i < seedText.length; i++) {
    h = Math.imul(h ^ seedText.charCodeAt(i), 3432918353)
    h = (h << 13) | (h >>> 19)
  }
  let a = h >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
