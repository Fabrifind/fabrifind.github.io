// Where the try-on images live. Everything follows a naming convention under
// public/tryon/<model>/, and optional files are probed at runtime, so adding
// a photo is enough: no code change needed.
//
//   public/tryon/woman/base_front.webp   the model in her base outfit (required)
//   public/tryon/woman/base_back.png     optional back view
//   public/tryon/woman/arms_front.webp   her forearms and hands cut out, laid over drawn skirts and trousers
//   public/tryon/woman/<garment>_front.png  the model wearing <garment> in plain cream, same pose and size,
//                                           transparent background (switches that garment to the photo method)
//   public/tryon/woman/<garment>_mask.png   white = garment, black = everything else

import { useEffect, useState } from 'react'
import { assetUrl } from '../assetUrl'

export type ModelId = 'woman' | 'man'

type ModelImages = {
  /** false until the photo exists; the stage shows a "coming soon" card */
  ready: boolean
  base_front: string
  base_back: string
  /** forearms and hands cut from base_front, and where that crop sits on it */
  arms: { src: string; x: number; y: number; w: number; h: number } | null
}

const dir = (model: ModelId) => assetUrl(`tryon/${model}/`)

export const MODELS: Record<ModelId, ModelImages> = {
  woman: {
    ready: true,
    base_front: `${dir('woman')}base_front.webp`,
    base_back: `${dir('woman')}base_back.png`,
    arms: { src: `${dir('woman')}arms_front.webp`, x: 313, y: 360, w: 384, h: 526 },
  },
  man: {
    ready: false,
    base_front: `${dir('man')}base_front.webp`,
    base_back: `${dir('man')}base_back.png`,
    arms: null,
  },
}

/** The photo's own size: landmarks and drawn garments use these pixel coordinates. */
export const PHOTO = { w: 1024, h: 1536 }

export const garmentPhoto = (model: ModelId, garment: string) => ({
  front: `${dir(model)}${garment}_front.png`,
  mask: `${dir(model)}${garment}_mask.png`,
})

// Each optional image is probed once per visit.
const known = new Map<string, boolean>()
const pending = new Map<string, Promise<boolean>>()

function probe(src: string) {
  if (known.has(src)) return Promise.resolve(known.get(src)!)
  let p = pending.get(src)
  if (!p) {
    p = new Promise<boolean>((resolve) => {
      const img = new Image()
      img.onload = () => resolve(true)
      img.onerror = () => resolve(false)
      img.src = src
    }).then((ok) => {
      known.set(src, ok)
      return ok
    })
    pending.set(src, p)
  }
  return p
}

/** true once every image in `srcs` has loaded; false if any is missing. */
export function useImagesExist(srcs: string[]) {
  const key = srcs.join('|')
  const [ok, setOk] = useState(() => srcs.length > 0 && srcs.every((s) => known.get(s) === true))
  useEffect(() => {
    let live = true
    if (!srcs.length) return setOk(false)
    Promise.all(srcs.map(probe)).then((r) => live && setOk(r.every(Boolean)))
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return ok
}
