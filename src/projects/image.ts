import { token } from '../styles/token'

/** Longest side of a stored sketch, in px. Keeps each one well under localStorage's limits. */
export const SKETCH_MAX = 900
const QUALITY = 0.85

function fromImage(img: HTMLImageElement | HTMLCanvasElement, w: number, h: number) {
  const s = Math.min(1, SKETCH_MAX / Math.max(w, h))
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(w * s))
  c.height = Math.max(1, Math.round(h * s))
  const g = c.getContext('2d')!
  // JPEG has no transparency: drawings on a clear canvas go onto paper white
  g.fillStyle = token('--paper', '#FFFDF9')
  g.fillRect(0, 0, c.width, c.height)
  g.drawImage(img, 0, 0, c.width, c.height)
  return c.toDataURL('image/jpeg', QUALITY)
}

/** A canvas (the sketch pad) as a downscaled JPEG data URL. */
export const canvasToSketch = (c: HTMLCanvasElement) => fromImage(c, c.width, c.height)

/** An uploaded image file as a downscaled JPEG data URL; rejects when it isn't an image we can open. */
export function fileToSketch(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(fromImage(img, img.naturalWidth, img.naturalHeight))
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('not an image'))
    }
    img.src = url
  })
}
