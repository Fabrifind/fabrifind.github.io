// The try-on's files: public/tryon/tryon.json (the dress form and garments, with
// their fit anchors) and public/tryon/fabric/fabric.json (one seamless tile per
// material, cut from its own photo). Both are made by scripts/tryon/prepare.py.
// Everything is fetched once per visit and cached.

import { useEffect, useState, useSyncExternalStore } from 'react'
import { assetUrl } from '../assetUrl'

export type Pt = [number, number]
export type AnchorName = 'neck' | 'shoulderL' | 'shoulderR' | 'waistL' | 'waistR'
export type Anchors = Partial<Record<AnchorName, Pt>>
export type Nudge = { x: number; y: number; scale: number }

export type FormAsset = { file: string; size: Pt; anchors: Anchors; tuned?: boolean }

export type GarmentAsset = {
  id: string
  name: string
  type: 'dress' | 'top' | 'skirt'
  file: string
  shade: string
  outline: string
  size: Pt
  anchors: Anchors
  nudge: Nudge
  tuned?: boolean
}

export type FabricAsset = {
  file: string
  name: string
  photo: string
  photoSize: Pt
  /** where the tile was cut from the photo; rotate: degrees counter-clockwise it was straightened by */
  crop: { x: number; y: number; size: number; rotate?: number }
  color: string
  sheen: number
  tileScale: number
}

export type TryonData = { form: FormAsset; garments: GarmentAsset[] }
export type FabricData = { tileSize: number; materials: Record<string, FabricAsset> }

export const tryonUrl = (file: string) => assetUrl(`tryon/${file}`)
export const fabricUrl = (file: string) => assetUrl(`tryon/fabric/${file}`)

/* ─────────────── JSON ─────────────── */

let dataPromise: Promise<{ tryon: TryonData; fabrics: FabricData }> | null = null
let loaded: { tryon: TryonData; fabrics: FabricData } | null = null

export function loadData() {
  if (!dataPromise) {
    const get = (u: string) =>
      fetch(u).then((r) => {
        if (!r.ok) throw new Error(`${u}: ${r.status}`)
        return r.json()
      })
    dataPromise = Promise.all([get(tryonUrl('tryon.json')), get(fabricUrl('fabric.json'))]).then(
      ([tryon, fabrics]) => (loaded = { tryon, fabrics }),
    )
    dataPromise.catch(() => {
      dataPromise = null
    })
  }
  return dataPromise
}

/** The data once it has loaded (null before). */
export function useTryonData() {
  const [d, setD] = useState(loaded)
  useEffect(() => {
    if (d) return
    let live = true
    loadData().then((x) => live && setD(x), () => undefined)
    return () => {
      live = false
    }
  }, [d])
  return d
}

export const garmentAsset = (d: TryonData, id: string) => d.garments.find((g) => g.id === id)

/* ─────────────── fit edits (?fit=1) ─────────────── */

// Fit mode changes anchors and nudges in place; this counter tells canvases to redraw.
let fitVersion = 0
const fitListeners = new Set<() => void>()
export function fitChanged() {
  fitVersion++
  fitListeners.forEach((l) => l())
}
export const useFitVersion = () =>
  useSyncExternalStore(
    (l) => {
      fitListeners.add(l)
      return () => fitListeners.delete(l)
    },
    () => fitVersion,
  )

/* ─────────────── images ─────────────── */

const images = new Map<string, Promise<HTMLImageElement>>()

export function loadImage(src: string) {
  let p = images.get(src)
  if (!p) {
    p = new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image()
      img.decoding = 'async'
      img.onload = () => resolve(img)
      img.onerror = () => reject(new Error(`could not load ${src}`))
      img.src = src
    })
    images.set(src, p)
    p.catch(() => images.delete(src))
  }
  return p
}

/**
 * A garment's pictures: the white photo, its shading map (its alpha is the mask),
 * the shading lifted for multiplying, a highlight map for sheen and its mask for hit tests.
 */
export type GarmentRes = {
  photo: HTMLImageElement
  shade: HTMLImageElement
  tone: HTMLCanvasElement
  highlight: HTMLCanvasElement
  alpha: Uint8ClampedArray
  /** per image row: leftmost and rightmost garment pixel (-1 where the row is empty) */
  spans: Int16Array
  w: number
  h: number
}

const garmentResCache = new Map<string, Promise<GarmentRes>>()

export function loadGarment(g: GarmentAsset) {
  let p = garmentResCache.get(g.id)
  if (!p) {
    p = Promise.all([loadImage(tryonUrl(g.file)), loadImage(tryonUrl(g.shade))]).then(([photo, shade]) => {
      const w = shade.naturalWidth
      const h = shade.naturalHeight
      const c = document.createElement('canvas')
      c.width = w
      c.height = h
      const x = c.getContext('2d', { willReadFrequently: true })!
      x.drawImage(shade, 0, 0)
      const img = x.getImageData(0, 0, w, h)
      const d = img.data
      const alpha = new Uint8ClampedArray(w * h)
      let sum = 0
      let n = 0
      for (let i = 0, j = 0; i < d.length; i += 4, j++) {
        alpha[j] = d[i + 3]
        if (d[i + 3] > 128) {
          sum += d[i] / 255
          n++
        }
      }
      // The map runs 0.35 (deepest fold) to 1 (brightest), so multiplying by it as is greys
      // a white fabric all over. Lift the mid-tones (a gamma that brings the garment's average
      // to 0.92) so the cloth keeps its own colour and only the folds go darker.
      const mean = n ? sum / n : 0.9
      const gamma = Math.min(1, Math.max(0.3, Math.log(0.92) / Math.log(Math.min(0.99, mean))))
      const tone = new ImageData(w, h)
      const t = tone.data
      for (let i = 0; i < d.length; i += 4) {
        const v = d[i] / 255
        t[i] = t[i + 1] = t[i + 2] = Math.pow(v, gamma) * 255
        t[i + 3] = d[i + 3]
        // highlight = shade^4.5: only the brightest folds stay light
        d[i] = d[i + 1] = d[i + 2] = Math.pow(v, 4.5) * 255
      }
      x.putImageData(img, 0, 0)
      const toneCanvas = document.createElement('canvas')
      toneCanvas.width = w
      toneCanvas.height = h
      toneCanvas.getContext('2d')!.putImageData(tone, 0, 0)
      const spans = new Int16Array(h * 2).fill(-1)
      for (let y = 0; y < h; y++) {
        let l = -1
        let r = -1
        for (let xx = 0; xx < w; xx++) {
          if (alpha[y * w + xx] > 128) {
            if (l < 0) l = xx
            r = xx
          }
        }
        spans[y * 2] = l
        spans[y * 2 + 1] = r
      }
      return { photo, shade, tone: toneCanvas, highlight: c, alpha, spans, w, h }
    })
    garmentResCache.set(g.id, p)
    p.catch(() => garmentResCache.delete(g.id))
  }
  return p
}

export const loadFabricTile = (f: FabricAsset) => loadImage(fabricUrl(f.file))
