import { useMemo, useRef } from 'react'
import { byId } from '../data/materials'
import { weaveOf } from '../fabric/texture'
import { TOILE_STIFFNESS, drapeOf, type Drape } from './drape'
import { outfitParts } from './garments'
import type { Look } from './looks'
import type { Camera } from './render'
import { useScene, useStageCanvas, type Outfit } from './useStage'

/** The whole stage, in the old model-photo coordinates that callers' crops are written in. */
export const CROP = { x: 172, y: 40, w: 680, h: 1490 }

export function drapeFor(fabric: string | null): Drape {
  const stiffness = (fabric ? byId(fabric)?.drapeSketch?.stiffness : undefined) ?? TOILE_STIFFNESS
  return drapeOf(stiffness, weaveOf(fabric ?? 'toile').sheen)
}

/** A look as an outfit: each garment wears its own fabric (look.parts), else the look's one fabric. */
export function outfitOf(look: Look): Outfit {
  const parts = outfitParts(look.garment)
  const fabrics: Record<string, string | null> = {}
  // a garment listed in parts with null is still the white garment, not the look's fabric
  parts.forEach((p) => (fabrics[p] = look.parts && p in look.parts ? look.parts[p] : look.fabric))
  return { parts, fabrics, dye: look.dye }
}

/** A crop of the old photo becomes a zoom on the form: same size ratio, centred a little higher. */
function cameraOf(crop: typeof CROP | undefined): Camera | undefined {
  if (!crop || crop === CROP) return undefined
  const z = Math.min(2, Math.max(1, CROP.h / crop.h))
  const f = (crop.y + crop.h / 2 - CROP.y) / CROP.h
  return { z, fy: f * 0.75 }
}

type Props = {
  look: Look
  /** part of the stage to show (old photo coordinates); defaults to all of it */
  crop?: typeof CROP
  className?: string
  title?: string
}

/** A small, still picture of a look on the dress form (pinned looks, compare, My Projects). */
export function LookFigure({ look, crop, className, title }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const outfit = useMemo(() => outfitOf(look), [look])
  const camera = useMemo(() => cameraOf(crop), [crop])
  const scene = useScene(outfit, camera)
  useStageCanvas(canvas, scene)
  return <canvas ref={canvas} className={className} role="img" aria-label={title} />
}
