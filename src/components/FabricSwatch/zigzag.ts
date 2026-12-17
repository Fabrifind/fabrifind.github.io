/**
 * A pinking-shear cut for a square swatch, as one clip-path polygon: the image itself is cut,
 * so whatever is behind shows between the teeth and there are no seams or inner border
 * (a stack of mask layers leaves faint lines where they meet).
 *
 *   teeth  teeth per side
 *   depth  how far each tooth bites in, in % of the side
 */
const cache = new Map<string, string>()

export function zigzag(teeth: number, depth: number) {
  const key = `${teeth}|${depth}`
  const hit = cache.get(key)
  if (hit) return hit
  const p = (x: number, y: number) => `${+x.toFixed(3)}% ${+y.toFixed(3)}%`
  const step = 100 / teeth
  const pts: string[] = []
  for (let i = 0; i < teeth; i++) pts.push(p(i * step, 0), p((i + 0.5) * step, depth))
  for (let i = 0; i < teeth; i++) pts.push(p(100, i * step), p(100 - depth, (i + 0.5) * step))
  for (let i = 0; i < teeth; i++) pts.push(p(100 - i * step, 100), p(100 - (i + 0.5) * step, 100 - depth))
  for (let i = 0; i < teeth; i++) pts.push(p(0, 100 - i * step), p(depth, 100 - (i + 0.5) * step))
  const out = `polygon(${pts.join(',')})`
  cache.set(key, out)
  return out
}
