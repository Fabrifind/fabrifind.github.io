// Seamless cloth tiles for the try-on: a larger piece of the generated weave
// (unlit, see fabricSvg's `flat`), rasterised once and made to repeat without
// seams by blending in a half-offset copy towards the edges.

import { useEffect, useState } from 'react'
import { fabricSvg, weaveOf } from '../fabric/texture'

/** One tile, in garment units (photo pixels). */
export const TILE = { w: 640, h: 512 }

/** Undressed garments are shown in a plain calico, like a toile. */
export const TOILE = 'toile'

/**
 * How far slubs and bars are pulled back towards the cloth's own colour.
 * The swatch is made to be seen small; spread over a whole dress its streaks read too loud.
 */
const CALM = 0.55

/** Edges of the tile meet the shifted copy's interior, which already wraps, so the tile repeats cleanly. */
function seamless(src: ImageData, tint: string) {
  const { width: w, height: h, data: d } = src
  const out = new ImageData(w, h)
  const o = out.data
  const n = parseInt(tint.slice(1), 16)
  const mean = [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  const ramp = (t: number) => {
    // 0 at the edges, 1 from a quarter in
    const u = Math.min(1, Math.min(t, 1 - t) * 4)
    return u * u * (3 - 2 * u)
  }
  for (let y = 0; y < h; y++) {
    const wy = ramp(y / h)
    const sy = (y + h / 2) % h
    for (let x = 0; x < w; x++) {
      const wt = Math.min(wy, ramp(x / w))
      const sx = (x + w / 2) % w
      const i = (y * w + x) * 4
      const j = (sy * w + sx) * 4
      for (let c = 0; c < 3; c++) {
        const v = d[i + c] * wt + d[j + c] * (1 - wt)
        o[i + c] = v + (mean[c] - v) * CALM
      }
      o[i + 3] = 255
    }
  }
  return out
}

const cache = new Map<string, string>()
const pending = new Map<string, Promise<string>>()

function render(id: string): Promise<string> {
  const svg = fabricSvg(id, { flat: true, scale: TILE.w / 320 }).replace(/\s{2,}/g, ' ')
  const src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const c = document.createElement('canvas')
      c.width = TILE.w
      c.height = TILE.h
      const g = c.getContext('2d', { willReadFrequently: true })
      if (!g) return resolve(src)
      g.drawImage(img, 0, 0, TILE.w, TILE.h)
      try {
        g.putImageData(seamless(g.getImageData(0, 0, TILE.w, TILE.h), weaveOf(id).tint), 0, 0)
        resolve(c.toDataURL('image/png'))
      } catch {
        resolve(src)
      }
    }
    img.onerror = reject
    img.src = src
  })
}

/** Starts rendering a tile ahead of time (e.g. for every fabric in the list). */
export function preloadTile(id: string) {
  if (cache.has(id)) return Promise.resolve(cache.get(id)!)
  let p = pending.get(id)
  if (!p) {
    p = render(id).then((uri) => {
      cache.set(id, uri)
      return uri
    })
    pending.set(id, p)
  }
  return p
}

/** The tile's data URI, or null while it renders. */
export function useFabricTile(id: string) {
  const [uri, setUri] = useState<string | null>(() => cache.get(id) ?? null)
  useEffect(() => {
    let live = true
    if (cache.has(id)) return setUri(cache.get(id)!)
    setUri(null)
    preloadTile(id).then((u) => live && setUri(u), () => undefined)
    return () => {
      live = false
    }
  }, [id])
  return uri
}

/** Paints the tile into a canvas-sized pattern source (for the sketch pad's fill). */
export function tileImage(id: string): Promise<HTMLImageElement> {
  return preloadTile(id).then(
    (uri) =>
      new Promise((resolve, reject) => {
        const img = new Image()
        img.onload = () => resolve(img)
        img.onerror = reject
        img.src = uri
      }),
  )
}
