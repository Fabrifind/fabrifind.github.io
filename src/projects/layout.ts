// The collage's automatic ("tidy") layout. Everything is in canvas-width units:
// the canvas is 100 wide, so x is already a % of the width. Stored y is a % of the
// canvas's base height (BASE_H units), so the page can grow past 100% when full.

import { byId } from '../data/materials'
import type { Chapter, Item, Pos } from './store'

/** base height of the canvas in width units (about the screenshot's 1148 × 1000) */
export const BASE_H = 87
/** room on the left and right for the mood words */
const X0 = 7.5
const X1 = 92.5
/** below the section word */
const Y0 = 8.5
const GAP = 3

export const DECOR = { seal: 'decor-seal', pearls: ['decor-pearl-0', 'decor-pearl-1', 'decor-pearl-2'] }
export const SAMPLES_ID = 'samples'

export type Size = { w: number; h: number }
export type Rect = Size & { x: number; y: number }

const lines = (text: string, perLine: number) =>
  Math.max(1, text.split('\n').reduce((n, p) => n + Math.max(1, Math.ceil(p.length / perLine)), 0))

/** Whether a material piece is drawn large (the first, then every fourth). */
export const isLargeMaterial = (i: number) => i % 4 === 0

/** How much room each kind of piece takes, matching the sizes in Collage.module.css. */
export function sizeOf(item: Item, indexOfKind: number): Size {
  switch (item.type) {
    case 'material': {
      const big = isLargeMaterial(indexOfKind)
      const hasStamps = !!byId(item.materialId)?.evidence.length
      return big ? { w: 20, h: 24.5 + (hasStamps ? 2.6 : 0) } : { w: 14, h: 19.5 + (hasStamps ? 2.6 : 0) }
    }
    case 'look':
      return { w: 15.5, h: 27 }
    case 'sketch':
      return { w: 16, h: 23.5 }
    case 'note':
      return item.kind === 'note'
        ? { w: 23, h: 3 + lines(item.text || ' ', 25) * 2.3 }
        : { w: 14, h: 4.6 + lines(item.text || ' ', 16) * 2.15 }
  }
}

export const samplesSize = (rows: number): Size => ({ w: 20.5, h: 8.5 + rows * 5 })
export const SEAL: Size = { w: 6, h: 6 }
export const PEARL: Size = { w: 1.8, h: 1.8 }

const overlaps = (a: Rect, b: Rect) =>
  a.x < b.x + b.w + GAP && b.x < a.x + a.w + GAP && a.y < b.y + b.h + GAP && b.y < a.y + a.h + GAP

/** First free spot, scanning top to bottom, left to right, around what's already placed. */
function place(size: Size, taken: Rect[]): Rect {
  const maxX = X1 - size.w
  for (let y = Y0; ; y += 0.5) {
    for (let x = X0; x <= maxX; x += 0.5) {
      const r = { ...size, x, y }
      if (!taken.some((t) => overlaps(r, t))) return r
    }
    if (y > 2000) return { ...size, x: X0, y }
  }
}

/** The pieces of a chapter, in tidy order: materials, looks, sketches, samples, notes, then the seal. */
export function piecesOf(ch: Chapter, sampleRows: number): { id: string; size: Size }[] {
  const n: Record<string, number> = {}
  const order = ['material', 'look', 'sketch', 'note'] as const
  const sized = ch.items.map((item) => {
    const k = (n[item.type] = (n[item.type] ?? -1) + 1)
    return { id: item.id, type: item.type, size: sizeOf(item, k) }
  })
  const by = (t: string) => sized.filter((s) => s.type === t)
  return [
    ...by(order[0]),
    ...by(order[1]),
    ...by(order[2]),
    ...(sampleRows ? [{ id: SAMPLES_ID, size: samplesSize(sampleRows) }] : []),
    ...by(order[3]),
    // decorations wait until the page has something on it, then go after everything
    ...(ch.items.length ? [{ id: DECOR.seal, size: SEAL }] : []),
  ]
}

export const toPos = (x: number, y: number): Pos => ({ x: round(x), y: round((y / BASE_H) * 100) })
export const fromPos = (p: Pos) => ({ x: p.x, y: (p.y / 100) * BASE_H })
const round = (v: number) => Math.round(v * 100) / 100

/**
 * Positions for every piece that doesn't have one yet (all of them when `fresh`),
 * fitted around the ones that do. Pearls sit at the corners of pieces, like pins.
 */
export function autoPositions(
  pieces: { id: string; size: Size }[],
  positions: Record<string, Pos>,
  fresh = false,
): Record<string, Pos> {
  const out: Record<string, Pos> = {}
  const taken: Rect[] = []
  if (!fresh)
    for (const p of pieces) {
      const at = positions[p.id]
      if (at) taken.push({ ...p.size, ...fromPos(at) })
    }
  const placed: Rect[] = []
  for (const p of pieces) {
    const at = !fresh && positions[p.id]
    if (at) {
      placed.push({ ...p.size, ...fromPos(at) })
      continue
    }
    const r = place(p.size, taken)
    taken.push(r)
    placed.push(r)
    out[p.id] = toPos(r.x, r.y)
  }
  // pearls: once, pinned at a corner of a piece (every other piece, or round one piece)
  const real = pieces.flatMap((p, i) => (p.id === DECOR.seal ? [] : [placed[i]]))
  if (!real.length) return out
  DECOR.pearls.forEach((id, k) => {
    if (!fresh && positions[id]) return
    const host = real[(k * 2 + 1) % real.length]
    const right = k % 2 === 0 || real.length > 2
    const r = {
      x: right ? Math.min(X1, host.x + host.w - 0.4) : Math.max(1, host.x - 1.4),
      y: k === 1 && real.length <= 2 ? host.y - 0.6 : host.y + host.h - 1.2,
    }
    out[id] = toPos(r.x, r.y)
  })
  return out
}

/** Height the canvas needs, in width units, for these rects (plus the caption row). */
export function canvasHeight(rects: Rect[]) {
  const bottom = rects.reduce((m, r) => Math.max(m, r.y + r.h), 0)
  return Math.max(BASE_H, bottom + 13)
}
