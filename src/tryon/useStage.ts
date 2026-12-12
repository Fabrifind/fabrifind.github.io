import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { byId } from '../data/materials'
import {
  garmentAsset,
  loadFabricTile,
  loadGarment,
  loadImage,
  tryonUrl,
  useFitVersion,
  useTryonData,
} from './assets'
import { dyeColor } from './looks'
import { drawScene, sameDress, type Camera, type Dressing, type Layout, type Reveal, type Scene } from './render'

/** What to put on the form: garment ids (skirt first), the fabric on each, and one dye. */
export type Outfit = { parts: string[]; fabrics: Record<string, string | null>; dye: string | null }

/**
 * The scene for an outfit, once its pictures have loaded. While a new one loads the
 * previous scene stays, so switching never flashes an empty form.
 */
export function useScene(outfit: Outfit, camera?: Camera): Scene | null {
  const data = useTryonData()
  const fitVersion = useFitVersion()
  const [scene, setScene] = useState<Scene | null>(null)
  const key = `${outfit.parts.join('+')}|${outfit.parts.map((p) => outfit.fabrics[p] ?? '').join(',')}|${outfit.dye}|${camera?.z}|${camera?.fy}`

  useEffect(() => {
    if (!data) return
    let live = true
    const { tryon, fabrics } = data
    const dye = dyeColor(outfit.dye)
    const assets = outfit.parts.flatMap((id) => garmentAsset(tryon, id) ?? [])
    Promise.all([
      loadImage(tryonUrl(tryon.form.file)),
      ...assets.map(async (asset) => {
        const fid = outfit.fabrics[asset.id]
        const fabric = fid && byId(fid) ? fabrics.materials[fid] ?? null : null
        const [res, tile] = await Promise.all([loadGarment(asset), fabric ? loadFabricTile(fabric) : null])
        return { asset, res, dress: { fabric, tile, dye } }
      }),
    ]).then(
      ([formImg, ...items]) => {
        if (live) setScene({ form: tryon.form, formImg: formImg as HTMLImageElement, items: items as Scene['items'], camera })
      },
      (e) => console.warn('[try-on]', e),
    )
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, key])

  // fit mode edits anchors in place: same scene, new object, so it redraws
  useEffect(() => {
    setScene((s) => (s ? { ...s } : s))
  }, [fitVersion])

  return scene
}

/** How long a fabric takes to sweep from the shoulders (or the skirt's waist) to the hem. */
const REVEAL_MS = 650
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)

/**
 * Keeps a canvas the size of its box at the screen's pixel density and draws the
 * scene into it. Returns the last layout (where the form and garments are) in a ref.
 * With `animate`, a garment whose fabric (or dye) changes shows the new one sweeping
 * down over the old; without it the new one simply replaces the old.
 */
export function useStageCanvas(canvas: RefObject<HTMLCanvasElement>, scene: Scene | null, sway = 0, animate = false) {
  const layout = useRef<Layout | null>(null)
  const [size, setSize] = useState({ w: 0, h: 0, dpr: 1 })
  const latest = useRef({ scene, sway, size })
  latest.current = { scene, sway, size }
  const reveals = useRef(new Map<string, { prev: Dressing; start: number }>())
  const shown = useRef<Scene | null>(null)
  const raf = useRef(0)

  useLayoutEffect(() => {
    const el = canvas.current
    if (!el) return
    const measure = () => {
      const r = el.getBoundingClientRect()
      setSize((s) =>
        s.w === r.width && s.h === r.height && s.dpr === window.devicePixelRatio
          ? s
          : { w: r.width, h: r.height, dpr: window.devicePixelRatio || 1 },
      )
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    // a moved window can change the pixel density without a resize
    const mq = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`)
    mq.addEventListener?.('change', measure)
    return () => {
      ro.disconnect()
      mq.removeEventListener?.('change', measure)
    }
  }, [canvas])

  useEffect(() => () => cancelAnimationFrame(raf.current), [])

  /** Draws the latest scene; true while a reveal is still running. */
  const paint = useCallback(() => {
    const el = canvas.current
    const { scene, sway, size } = latest.current
    if (!el || !size.w || !size.h) return false
    const dpr = Math.min(size.dpr, 3)
    const W = Math.round(size.w * dpr)
    const H = Math.round(size.h * dpr)
    if (el.width !== W) el.width = W
    if (el.height !== H) el.height = H
    const ctx = el.getContext('2d')
    if (!ctx) return false
    if (!scene) {
      ctx.clearRect(0, 0, W, H)
      layout.current = null
      return false
    }
    const now = performance.now()
    const live = new Map<string, Reveal>()
    reveals.current.forEach((r, id) => {
      const t = (now - r.start) / REVEAL_MS
      if (t >= 1) reveals.current.delete(id)
      else live.set(id, { prev: r.prev, t: easeOut(Math.max(0, t)) })
    })
    layout.current = drawScene(ctx, { ...scene, sway }, size.w, size.h, dpr, live)
    return reveals.current.size > 0
  }, [canvas])

  useLayoutEffect(() => {
    // a garment still on the form whose dressing changed: sweep the new fabric over the old
    const before = shown.current
    if (scene !== before) {
      if (!animate || !scene) reveals.current.clear()
      else if (before) {
        const now = performance.now()
        scene.items.forEach((it) => {
          const old = before.items.find((o) => o.asset.id === it.asset.id)
          if (old && !sameDress(old.dress, it.dress)) reveals.current.set(it.asset.id, { prev: old.dress, start: now })
        })
        // garments taken off stop revealing
        reveals.current.forEach((_, id) => !scene.items.some((i) => i.asset.id === id) && reveals.current.delete(id))
      }
      shown.current = scene
    }
    cancelAnimationFrame(raf.current)
    if (paint()) {
      const step = () => {
        if (paint()) raf.current = requestAnimationFrame(step)
      }
      raf.current = requestAnimationFrame(step)
    }
  }, [scene, size, sway, animate, paint])

  return { layout, size }
}
