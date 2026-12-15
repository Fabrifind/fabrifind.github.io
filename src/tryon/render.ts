// Drawing the dress form and garments on a canvas.
//
// Fit: a dress or top is scaled so its shoulder (or strap) width is the form's
// shoulder width × 1.04 and moved so its neck point lands on the form's; the skirt
// is scaled so its waist is the form's waist × 1.06 and its waist line meets the
// form's. Then each garment's own "nudge" from tryon.json is applied.
//
// Fabric: the material's tile is repeated over the garment (never stretched),
// clipped to the garment's mask, multiplied by its shading map so the photo's own
// folds and drape show through, and lit with a soft sheen on the brightest folds.

import type { Anchors, FabricAsset, FormAsset, GarmentAsset, GarmentRes, Pt } from './assets'

/** Image pixels → stage CSS pixels: X = x + px · s. */
export type Placed = { x: number; y: number; s: number }

/** Zoom into part of the stage (the old polaroid crops): scale z about stage height fraction fy. */
export type Camera = { z: number; fy: number }

const dist = (a: Pt, b: Pt) => Math.hypot(b[0] - a[0], b[1] - a[1])
const mid = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]

/** Breathing room above and below the form, as a share of the stage height. */
const PAD_TOP = 0.09
const PAD_BOTTOM = 0.035
/** Fabric tile on screen: this share of the form's displayed height, times the material's tileScale. */
export const TILE_OF_FORM = 0.14
const SHOULDER_EASE = 1.04
const WAIST_EASE = 1.06

export function placeForm(form: FormAsset, W: number, H: number, camera?: Camera): Placed {
  const s = (H * (1 - PAD_TOP - PAD_BOTTOM)) / form.size[1]
  const p = { x: (W - form.size[0] * s) / 2, y: H * PAD_TOP, s }
  if (!camera || camera.z === 1) return p
  const cy = camera.fy * H
  return { x: (p.x - W / 2) * camera.z + W / 2, y: (p.y - cy) * camera.z + H / 2, s: s * camera.z }
}

/** Where the garment's neck (or waist) point goes, and how big it is, before the nudge. */
function fitOf(form: Anchors, g: GarmentAsset) {
  const a = g.anchors
  if (g.type === 'skirt' && a.waistL && a.waistR && form.waistL && form.waistR) {
    return {
      scale: (dist(form.waistL, form.waistR) * WAIST_EASE) / Math.max(1, dist(a.waistL, a.waistR)),
      from: mid(a.waistL, a.waistR),
      to: mid(form.waistL, form.waistR),
    }
  }
  if (a.shoulderL && a.shoulderR && a.neck && form.shoulderL && form.shoulderR && form.neck) {
    return {
      scale: (dist(form.shoulderL, form.shoulderR) * SHOULDER_EASE) / Math.max(1, dist(a.shoulderL, a.shoulderR)),
      from: a.neck,
      to: form.neck,
    }
  }
  return null
}

export function placeGarment(form: FormAsset, fp: Placed, g: GarmentAsset): Placed {
  const f = fitOf(form.anchors, g)
  if (!f) return { x: fp.x, y: fp.y, s: fp.s }
  const n = g.nudge ?? { x: 0, y: 0, scale: 1 }
  const gs = f.scale * (n.scale || 1) * fp.s
  // nudge x and y are % of the form's height, so both axes use the same unit
  const unit = (form.size[1] * fp.s) / 100
  return {
    x: fp.x + f.to[0] * fp.s + n.x * unit - f.from[0] * gs,
    y: fp.y + f.to[1] * fp.s + n.y * unit - f.from[1] * gs,
    s: gs,
  }
}

/* ─────────────── one garment layer ─────────────── */

export type Dressing = { fabric: FabricAsset | null; tile: HTMLImageElement | null; dye: string | null }

const layerCache = new Map<string, HTMLCanvasElement>()
const LAYER_CACHE_MAX = 24

/**
 * The garment as it is worn, in device pixels: the white photo when no fabric
 * is on it, otherwise the fabric pattern shaded by the garment's own folds.
 * `origin` anchors the pattern (the form's top-left) so tiles line up across garments.
 */
export function garmentLayer(
  g: GarmentAsset,
  res: GarmentRes,
  dress: Dressing,
  placed: Placed,
  origin: { x: number; y: number },
  tilePx: number,
  dpr: number,
): HTMLCanvasElement {
  const w = Math.max(1, Math.round(res.w * placed.s * dpr))
  const h = Math.max(1, Math.round(res.h * placed.s * dpr))
  const ox = (origin.x - placed.x) * dpr
  const oy = (origin.y - placed.y) * dpr
  const key = [g.id, dress.fabric?.file ?? '-', dress.dye ?? '-', w, h, ox.toFixed(1), oy.toFixed(1), tilePx.toFixed(2)].join('|')
  const hit = layerCache.get(key)
  if (hit) {
    layerCache.delete(key)
    layerCache.set(key, hit)
    return hit
  }

  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const x = c.getContext('2d')!
  x.imageSmoothingQuality = 'high'

  if (dress.fabric && dress.tile) {
    // 1. the fabric, repeated at its true size
    const pat = x.createPattern(dress.tile, 'repeat')!
    const k = (tilePx * dpr) / dress.tile.naturalWidth
    pat.setTransform(new DOMMatrix().translateSelf(ox, oy).scaleSelf(k, k))
    x.fillStyle = pat
    x.fillRect(0, 0, w, h)
  } else {
    x.drawImage(res.photo, 0, 0, w, h)
  }
  // 2. dye over the cloth only, before shading
  if (dress.dye) {
    x.globalCompositeOperation = 'multiply'
    x.fillStyle = dress.dye
    x.fillRect(0, 0, w, h)
  }
  // 3. clip to the garment
  x.globalCompositeOperation = 'destination-in'
  x.drawImage(res.shade, 0, 0, w, h)
  if (dress.fabric && dress.tile) {
    // 4. the garment's own folds, pleats and ruching (the shading map, mid-tones lifted)
    x.globalCompositeOperation = 'multiply'
    x.drawImage(res.tone, 0, 0, w, h)
    x.globalCompositeOperation = 'destination-in'
    x.drawImage(res.shade, 0, 0, w, h)
    // 5. sheen on the brightest folds
    if (dress.fabric.sheen > 0) {
      x.globalCompositeOperation = 'screen'
      x.globalAlpha = dress.fabric.sheen * 0.5
      x.drawImage(res.highlight, 0, 0, w, h)
      x.globalAlpha = 1
      x.globalCompositeOperation = 'destination-in'
      x.drawImage(res.shade, 0, 0, w, h)
    }
  }
  x.globalCompositeOperation = 'source-over'

  layerCache.set(key, c)
  if (layerCache.size > LAYER_CACHE_MAX) layerCache.delete(layerCache.keys().next().value!)
  return c
}

/* ─────────────── the form under the garments ─────────────── */

/**
 * Below this point (a share of the way from the form's shoulders to its waist) a worn
 * garment hides the form: cloth stretches over the hips, it doesn't leave them bare. So
 * there the form shows only inside the garments' outlines. Above it the shoulders and
 * chest show as they are, so straps and armholes still read.
 */
const HIDE_FROM = 0.55
/**
 * Above this point (a share of the way from the form's shoulders to its waist, about the
 * armpits) nothing can hang in the air beside the form: straps photographed on a hanger
 * are cut where they meet the shoulder instead of sticking up past it.
 */
const AIR_TO = 0.375
/**
 * A top stops hiding the form where its hem turns into a point (the corset): the width
 * drops below this share of what it was a little higher up. A gently tapered hem (the
 * cami) keeps covering the form to its edge.
 */
const POINT_DROP = 0.95

const formCache = new Map<string, HTMLCanvasElement>()

function formLayer(scene: Scene, L: Layout, dpr: number): HTMLCanvasElement | HTMLImageElement {
  if (!scene.items.length) return scene.formImg
  const f = L.form
  const fw = scene.form.size[0] * f.s
  const fh = scene.form.size[1] * f.s
  const w = Math.max(1, Math.round(fw * dpr))
  const h = Math.max(1, Math.round(fh * dpr))
  const key = [w, h, ...L.garments.map((g) => `${g.id}:${g.placed.x.toFixed(1)},${g.placed.y.toFixed(1)},${g.placed.s.toFixed(4)}`)].join('|')
  const hit = formCache.get(key)
  if (hit) return hit
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const x = c.getContext('2d')!
  x.drawImage(scene.formImg, 0, 0, w, h)
  const a = scene.form.anchors
  const sy = a.shoulderL?.[1] ?? 0
  const wy = a.waistL?.[1] ?? sy
  const fromY = f.y + (sy + (wy - sy) * HIDE_FROM) * f.s // stage px
  x.globalCompositeOperation = 'destination-out'
  scene.items.forEach((it, i) => {
    const p = L.garments[i].placed
    const ga = it.asset.anchors
    // a skirt from its waistband's lower corner down: above that the band is still slanting
    // in, and hiding the form there would leave a sliver of backdrop across the waist
    const top =
      it.asset.type === 'skirt'
        ? Math.ceil(Math.max(ga.waistL?.[1] ?? 0, ga.waistR?.[1] ?? 0))
        : Math.max(0, Math.floor((fromY - p.y) / p.s))
    const back = Math.max(2, Math.round(it.res.h * 0.02))
    // a top's hem that turns into a point (the corset) is where the form shows again below it;
    // stop where its sides start to slope in
    let end = it.res.h
    if (it.asset.type === 'top') {
      for (let v = top + back; v < it.res.h; v++) {
        const l = it.res.spans[v * 2]
        const pl = it.res.spans[(v - back) * 2]
        if (l < 0 || pl < 0) continue
        if (it.res.spans[v * 2 + 1] - l < (it.res.spans[(v - back) * 2 + 1] - pl) * POINT_DROP) {
          // walk back up to where the sides started turning in
          const w = (u: number) => (it.res.spans[u * 2] < 0 ? 0 : it.res.spans[u * 2 + 1] - it.res.spans[u * 2])
          let u = v
          while (u > top && w(u - 1) > w(u)) u--
          end = u
          break
        }
      }
    }
    for (let v = top; v < end; v++) {
      const l = it.res.spans[v * 2]
      if (l < 0) continue
      const r = it.res.spans[v * 2 + 1]
      // this garment row, in form-canvas device px
      const y0 = (p.y + v * p.s - f.y) * dpr
      const y1 = (p.y + (v + 1) * p.s - f.y) * dpr
      const xl = (p.x + l * p.s - f.x) * dpr
      const xr = (p.x + (r + 1) * p.s - f.x) * dpr
      // whole device pixels, overlapping the next row, so no hairline of form is left between rows;
      // 1 px inside the garment edge so none shows through its anti-aliased edge
      const top0 = Math.floor(y0)
      const hh = Math.ceil(y1) - top0 + 1
      x.fillRect(0, top0, Math.max(0, Math.ceil(xl + dpr)), hh)
      const right0 = Math.floor(xr - dpr)
      x.fillRect(right0, top0, w - right0, hh)
    }
  })
  formCache.set(key, c)
  if (formCache.size > 12) formCache.delete(formCache.keys().next().value!)
  return c
}

/** Where a garment can't be: beside the form above its armpits, in stage px (device px canvas). */
let airCache: { key: string; c: HTMLCanvasElement } | null = null
function airMask(scene: Scene, L: Layout, W: number, H: number, dpr: number): HTMLCanvasElement {
  const f = L.form
  const a = scene.form.anchors
  const sy = a.shoulderL?.[1] ?? 0
  const wy = a.waistL?.[1] ?? sy
  const cutY = f.y + (sy + (wy - sy) * AIR_TO) * f.s
  const key = [W, H, dpr, f.x.toFixed(1), f.y.toFixed(1), f.s.toFixed(4)].join('|')
  if (airCache?.key === key) return airCache.c
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(W * dpr))
  c.height = Math.max(1, Math.round(H * dpr))
  const x = c.getContext('2d')!
  x.setTransform(dpr, 0, 0, dpr, 0, 0)
  x.fillStyle = '#000'
  x.fillRect(0, 0, W, Math.max(0, cutY))
  x.globalCompositeOperation = 'destination-out'
  x.drawImage(scene.formImg, f.x, f.y, scene.form.size[0] * f.s, scene.form.size[1] * f.s)
  airCache = { key, c }
  return c
}

/* ─────────────── the whole stage ─────────────── */

export type SceneItem = { asset: GarmentAsset; res: GarmentRes; dress: Dressing }

export type Scene = {
  form: FormAsset
  formImg: HTMLImageElement
  /** drawn in order: skirt, then top */
  items: SceneItem[]
  camera?: Camera
  /** "let it move": horizontal swing of each garment's hem, in px, pivoting at its top */
  sway?: number
}

export type Layout = { form: Placed; formH: number; tilePx: number; garments: { id: string; placed: Placed }[] }

export function layoutOf(scene: Pick<Scene, 'form' | 'camera'> & { items: { asset: GarmentAsset }[] }, W: number, H: number): Layout {
  const form = placeForm(scene.form, W, H, scene.camera)
  const formH = scene.form.size[1] * form.s
  return {
    form,
    formH,
    tilePx: formH * TILE_OF_FORM,
    garments: scene.items.map((it) => ({ id: it.asset.id, placed: placeGarment(scene.form, form, it.asset) })),
  }
}

/** A fabric being revealed on a garment: the old dressing, and how far (0…1, eased) the new one has come down. */
export type Reveal = { prev: Dressing; t: number }

export const sameDress = (a: Dressing, b: Dressing) => a.fabric?.file === b.fabric?.file && a.dye === b.dye

/** How soft the wipe's leading edge is, as a share of the garment's height. */
const WIPE_FEATHER = 0.14
let wipeCanvas: HTMLCanvasElement | null = null

/** The new layer, shown from its top down to `t` of the way to the hem, with a feathered edge. */
function wipedLayer(layer: HTMLCanvasElement, t: number): HTMLCanvasElement {
  const c = (wipeCanvas ??= document.createElement('canvas'))
  if (c.width !== layer.width) c.width = layer.width
  if (c.height !== layer.height) c.height = layer.height
  const x = c.getContext('2d')!
  x.globalCompositeOperation = 'copy'
  x.drawImage(layer, 0, 0)
  const h = layer.height
  const f = h * WIPE_FEATHER
  // the edge travels from just above the top (nothing shown) to a feather below the hem (all shown)
  const edge = -f + t * (h + 2 * f)
  const g = x.createLinearGradient(0, edge - f, 0, edge)
  g.addColorStop(0, 'rgba(0,0,0,1)')
  g.addColorStop(1, 'rgba(0,0,0,0)')
  x.globalCompositeOperation = 'destination-in'
  x.fillStyle = g
  x.fillRect(0, 0, c.width, h)
  x.globalCompositeOperation = 'source-over'
  return c
}

export function drawScene(
  ctx: CanvasRenderingContext2D,
  scene: Scene,
  W: number,
  H: number,
  dpr: number,
  reveals?: Map<string, Reveal>,
): Layout {
  const L = layoutOf(scene, W, H)
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.imageSmoothingQuality = 'high'
  const f = L.form
  ctx.drawImage(formLayer(scene, L, dpr), f.x, f.y, scene.form.size[0] * f.s, scene.form.size[1] * f.s)

  scene.items.forEach((it, i) => {
    const p = L.garments[i].placed
    const tilePx = L.tilePx * (it.dress.fabric?.tileScale ?? 1)
    const reveal = reveals?.get(it.asset.id)
    const layer = garmentLayer(it.asset, it.res, it.dress, p, f, tilePx, dpr)
    // mid-reveal: the old fabric underneath until the new one has covered it
    const under = reveal && reveal.t < 1
      ? garmentLayer(it.asset, it.res, reveal.prev, p, f, L.tilePx * (reveal.prev.fabric?.tileScale ?? 1), dpr)
      : null
    const gw = it.res.w * p.s
    const gh = it.res.h * p.s
    ctx.save()
    if (scene.sway) {
      // skew about the garment's top edge: the hem swings, the shoulders stay put
      ctx.translate(p.x + gw / 2, p.y)
      ctx.transform(1, 0, scene.sway / Math.max(gh, 1), 1, 0, 0)
      ctx.translate(-(p.x + gw / 2), -p.y)
    }
    if (under && reveal) {
      ctx.drawImage(under, p.x, p.y, gw, gh)
      ctx.drawImage(wipedLayer(layer, reveal.t), p.x, p.y, gw, gh)
    } else {
      ctx.drawImage(layer, p.x, p.y, gw, gh)
    }
    ctx.restore()
  })
  if (scene.items.length) {
    // straps that stick up past the shoulders are cut where they meet the form
    ctx.save()
    ctx.globalCompositeOperation = 'destination-out'
    ctx.drawImage(airMask(scene, L, W, H, dpr), 0, 0, W, H)
    ctx.restore()
  }
  return L
}

/** The garment under a stage point, topmost first. */
export function garmentAt(scene: Scene, L: Layout, px: number, py: number): string | null {
  for (let i = scene.items.length - 1; i >= 0; i--) {
    const it = scene.items[i]
    const p = L.garments[i].placed
    const u = Math.floor((px - p.x) / p.s)
    const v = Math.floor((py - p.y) / p.s)
    if (u < 0 || v < 0 || u >= it.res.w || v >= it.res.h) continue
    if (it.res.alpha[v * it.res.w + u] > 100) return it.asset.id
  }
  return null
}

/**
 * The fabric under a stage point, and where in the material's photo that bit of cloth
 * came from (photo pixels), for the loupe.
 */
export function fabricAt(scene: Scene, L: Layout, px: number, py: number) {
  const id = garmentAt(scene, L, px, py)
  const it = id ? scene.items.find((i) => i.asset.id === id) : null
  const fabric = it?.dress.fabric
  if (!fabric) return null
  const tp = L.tilePx * fabric.tileScale
  const frac = (n: number) => n - Math.floor(n)
  // the pattern starts at the form's top-left corner (see garmentLayer)
  const u = frac((px - L.form.x) / tp)
  const v = frac((py - L.form.y) / tp)
  const { x, y, size, rotate = 0 } = fabric.crop
  const cx = x + size / 2
  const cy = y + size / 2
  const dx = (u - 0.5) * size
  const dy = (v - 0.5) * size
  // a straightened crop: undo its turn to find the spot in the original photo
  const a = (rotate * Math.PI) / 180
  return {
    garment: id!,
    fabric,
    photoX: cx + Math.cos(a) * dx - Math.sin(a) * dy,
    photoY: cy + Math.sin(a) * dx + Math.cos(a) * dy,
  }
}
