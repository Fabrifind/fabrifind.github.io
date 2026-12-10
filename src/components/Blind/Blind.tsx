import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { config, curtainPhoto, curtainUrl } from '../../config'
import { useIntro } from '../../intro/IntroProvider'
import { fabricMap, gatheredness } from '../../intro/geometry'
import { blindShape, hemMask } from './hem'
import styles from './Blind.module.css'

/**
 * The Roman blind, made from one photo of cloth. Each section is a clipped window onto one
 * continuous piece of fabric: the outer element scales to the pleat height,
 * the inner counter-scales so the print stays true while it folds. Everything
 * is written straight to transforms/opacity from a single motion value.
 */
export function Blind() {
  const { mv, dims, dimsRef, stage } = useIntro()
  const N = config.folds
  const shape = blindShape(config.blindStyle, dims.mobile)

  const panels = useRef<(HTMLDivElement | null)[]>([])
  const inners = useRef<(HTMLDivElement | null)[]>([])
  const shades = useRef<(HTMLDivElement | null)[]>([])
  const underlay = useRef<HTMLDivElement>(null)
  const ruche = useRef<HTMLDivElement>(null)
  const hem = useRef<HTMLDivElement>(null)

  // One photo, scaled to cover the whole lowered blind (like background-size: cover)
  // and centred; each section shows its own slice of it.
  const tile = useMemo(() => {
    const k = Math.max(dims.W / curtainPhoto.w, dims.L / curtainPhoto.h)
    const w = curtainPhoto.w * k
    const h = curtainPhoto.h * k
    return {
      size: `${w.toFixed(1)}px ${h.toFixed(1)}px`,
      cx: `${((dims.W - w) / 2).toFixed(1)}px`,
      cy: `${((dims.L - h) / 2).toFixed(1)}px`,
      offsets: Array<number>(N).fill(0),
    }
  }, [dims.W, dims.L, N])
  const offsets = useRef(tile.offsets)
  offsets.current = tile.offsets

  const mask = useMemo(
    () => hemMask(config.hem, shape.scallops, shape.depth, shape.wobble),
    [shape.scallops, shape.depth, shape.wobble],
  )

  useLayoutEffect(() => {
    const render = (b: number) => {
      const d = dimsRef.current!
      const map = fabricMap(b, d)
      const rMin = d.Gs / d.L
      for (let i = 0; i < N; i++) {
        const top = map(i * d.h)
        const bot = map((i + 1) * d.h)
        const s = Math.max((bot - top) / d.h, 0.001)
        const fold = Math.min(1, Math.max(0, (1 - s) / (1 - rMin)))
        const p = panels.current[i]
        const inner = inners.current[i]
        const shade = shades.current[i]
        if (p) p.style.transform = `translate3d(0, ${top}px, 0) scaleY(${s})`
        if (inner) inner.style.transform = `scaleY(${1 / s}) translateY(${-offsets.current[i] * fold}px)`
        if (shade) shade.style.opacity = String(fold)
      }
      const g = gatheredness(b, d)
      if (underlay.current) underlay.current.style.transform = `scaleY(${b / d.L})`
      if (ruche.current) {
        ruche.current.style.transform = `scaleY(${b / d.L})`
        ruche.current.style.opacity = String(shape.ruche * g)
      }
      if (hem.current) hem.current.style.transform = `translate3d(0, ${b}px, 0)`
    }
    render(mv.b.get())
    return mv.b.on('change', render)
  }, [mv.b, dimsRef, N, shape.ruche, dims])

  // Let clicks through to the page once the blind is up.
  const interactive = stage !== 'done'

  return (
    <div
      className={styles.blind}
      aria-hidden="true"
      style={{
        pointerEvents: interactive ? 'auto' : 'none',
        // quoted: once inlined, the print is a data: URI containing quotes
        ['--fabric' as string]: `url("${curtainUrl()}")`,
        ['--tile' as string]: tile.size,
        ['--cx' as string]: tile.cx,
        ['--cy' as string]: tile.cy,
        ['--L' as string]: `${dims.L}px`,
        ['--hem' as string]: `${config.hem}px`,
      }}
    >
      <div ref={underlay} className={styles.underlay} style={{ height: dims.L }} />
      {Array.from({ length: N }, (_, i) => (
        <div
          key={i}
          ref={(el) => (panels.current[i] = el)}
          className={styles.panel}
          style={{ height: dims.h + 0.75, zIndex: i + 1 }}
        >
          <div
            ref={(el) => (inners.current[i] = el)}
            className={styles.inner}
            style={{ height: dims.h + 0.75, ['--offset' as string]: `${-i * dims.h}px` }}
          />
          <div ref={(el) => (shades.current[i] = el)} className={styles.shade} />
        </div>
      ))}
      {shape.ruche > 0 && (
        <div
          ref={ruche}
          className={styles.ruche}
          style={{ height: dims.L, backgroundSize: `${100 / Math.max(shape.scallops, 1)}% 100%` }}
        />
      )}
      {/* the wrapper casts the shadow so it follows the scalloped edge */}
      <div ref={hem} className={styles.hemWrap}>
        <div className={styles.hem} style={{ maskImage: mask, WebkitMaskImage: mask }}>
          <div className={styles.stitch} />
        </div>
      </div>
    </div>
  )
}
