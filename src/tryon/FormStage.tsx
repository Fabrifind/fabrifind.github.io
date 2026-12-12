import { useEffect, useRef, useState } from 'react'
import { assetUrl } from '../assetUrl'
import { useIntro } from '../intro/IntroProvider'
import { PearlPin } from '../components/PearlPin/PearlPin'
import { FitDots } from './FitMode'
import { fabricAt, garmentAt } from './render'
import { useScene, useStageCanvas, type Outfit } from './useStage'
import styles from './FormStage.module.css'

export const DRAG_TYPE = 'application/x-mf-material'

type Props = {
  outfit: Outfit
  /** false for menswear: a "coming soon" card instead of the form */
  ready: boolean
  /** a fabric dropped on the stage, and the garment under the drop point (null: none there) */
  onDropFabric: (materialId: string, garment: string | null) => void
  /** ?fit=1: draggable anchor dots for tuning */
  fit: boolean
  /** the garment fit mode is tuning */
  fitGarment: string | null
  /** "let it move": px the hems swing */
  sway: number
  label: string
}

/** The loupe's lens, in px. */
const LENS = 140
/** Hold this long on a touch screen to bring up the loupe. */
const LONG_PRESS_MS = 450

type Loupe = {
  /** lens centre, in the stage wrapper's px */
  x: number
  y: number
  photo: string
  photoSize: readonly [number, number]
  /** the spot in the photo under the pointer, in photo px */
  px: number
  py: number
  rotate: number
  name: string
}

/** The dress form in the studio arch, wearing the outfit; fabrics can be dropped onto it. */
export function FormStage({ outfit, ready, onDropFabric, fit, fitGarment, sway, label }: Props) {
  const { reducedMotion } = useIntro()
  const [over, setOver] = useState(false)
  const [loupe, setLoupe] = useState<Loupe | null>(null)
  const wrap = useRef<HTMLDivElement>(null)
  const arch = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const scene = useScene(outfit)
  const { layout, size } = useStageCanvas(canvas, ready ? scene : null, sway, !reducedMotion)

  const pointIn = (e: { clientX: number; clientY: number }) => {
    const r = arch.current!.getBoundingClientRect()
    return [e.clientX - r.left, e.clientY - r.top] as const
  }

  /** The loupe for a pointer at client (cx, cy), or null off the fabric. `lift` raises it above a finger. */
  const loupeAt = (cx: number, cy: number, lift: number): Loupe | null => {
    if (!scene || !layout.current || !arch.current || !wrap.current) return null
    const [x, y] = pointIn({ clientX: cx, clientY: cy })
    const hit = fabricAt(scene, layout.current, x, y)
    if (!hit) return null
    const w = wrap.current.getBoundingClientRect()
    return {
      x: cx - w.left,
      y: cy - w.top - lift,
      photo: assetUrl(hit.fabric.photo),
      photoSize: hit.fabric.photoSize,
      px: hit.photoX,
      py: hit.photoY,
      rotate: hit.fabric.crop.rotate ?? 0,
      name: hit.fabric.name,
    }
  }
  const loupeRef = useRef(loupeAt)
  loupeRef.current = loupeAt
  const loupeOn = ready && !fit

  // touch: a long press brings the loupe up under the finger; it follows until lifted
  useEffect(() => {
    const el = arch.current
    if (!el || !loupeOn) return
    let timer = 0
    let held = false
    let start: [number, number] = [0, 0]
    const end = () => {
      clearTimeout(timer)
      if (held) setLoupe(null)
      held = false
    }
    const onStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return end()
      const t = e.touches[0]
      start = [t.clientX, t.clientY]
      clearTimeout(timer)
      timer = window.setTimeout(() => {
        const l = loupeRef.current(start[0], start[1], LENS * 0.75)
        if (!l) return
        held = true
        setLoupe(l)
      }, LONG_PRESS_MS)
    }
    const onMove = (e: TouchEvent) => {
      const t = e.touches[0]
      if (!held) {
        // moved before the press was long enough: it's a scroll
        if (Math.hypot(t.clientX - start[0], t.clientY - start[1]) > 10) clearTimeout(timer)
        return
      }
      e.preventDefault()
      setLoupe(loupeRef.current(t.clientX, t.clientY, LENS * 0.75))
    }
    const noMenu = (e: Event) => held && e.preventDefault()
    el.addEventListener('touchstart', onStart, { passive: true })
    el.addEventListener('touchmove', onMove, { passive: false })
    el.addEventListener('touchend', end)
    el.addEventListener('touchcancel', end)
    el.addEventListener('contextmenu', noMenu)
    return () => {
      end()
      el.removeEventListener('touchstart', onStart)
      el.removeEventListener('touchmove', onMove)
      el.removeEventListener('touchend', end)
      el.removeEventListener('touchcancel', end)
      el.removeEventListener('contextmenu', noMenu)
    }
  }, [loupeOn])

  useEffect(() => {
    if (!loupeOn) setLoupe(null)
  }, [loupeOn])

  return (
    <div ref={wrap} className={styles.wrap}>
      <div
        ref={arch}
        className={`${styles.arch} ${over ? styles.over : ''}`}
        onPointerMove={(e) => {
          if (!loupeOn || e.pointerType === 'touch') return
          setLoupe(e.buttons ? null : loupeAt(e.clientX, e.clientY, 0))
        }}
        onPointerLeave={(e) => e.pointerType !== 'touch' && setLoupe(null)}
        onDragOver={(e) => {
          if (!ready || !e.dataTransfer.types.includes(DRAG_TYPE)) return
          e.preventDefault()
          e.dataTransfer.dropEffect = 'copy'
          if (!over) setOver(true)
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false)
        }}
        onDrop={(e) => {
          const id = e.dataTransfer.getData(DRAG_TYPE)
          setOver(false)
          if (!id) return
          e.preventDefault()
          const [x, y] = pointIn(e)
          const under = scene && layout.current ? garmentAt(scene, layout.current, x, y) : null
          onDropFabric(id, under)
          setLoupe(null)
        }}
      >
        <span className={styles.pearl} aria-hidden="true">
          <PearlPin size={13} needle={0} />
        </span>
        {ready ? (
          <>
            <canvas ref={canvas} className={styles.canvas} role="img" aria-label={label} />
            {!outfit.parts.length && <p className={styles.hint}>Pick a garment below</p>}
            {fit && scene && <FitDots scene={scene} size={size} garment={fitGarment} pointIn={pointIn} />}
          </>
        ) : (
          <div className={styles.soon}>
            <p className={styles.soonScript}>menswear</p>
            <p className={styles.soonText}>menswear model coming soon</p>
          </div>
        )}
      </div>
      {loupe && (
        <div
          className={`${styles.loupe} ${reducedMotion ? styles.still : ''}`}
          style={{ left: loupe.x - LENS / 2, top: loupe.y - LENS / 2, width: LENS }}
          aria-hidden="true"
        >
          <div className={styles.lens} style={{ width: LENS, height: LENS }}>
            {/* the material's own photo, one photo pixel per screen pixel, centred on the spot under the pointer */}
            <img
              className={styles.lensPhoto}
              src={loupe.photo}
              alt=""
              width={loupe.photoSize[0]}
              height={loupe.photoSize[1]}
              style={{
                transformOrigin: `${loupe.px}px ${loupe.py}px`,
                transform: `translate(${LENS / 2 - loupe.px}px, ${LENS / 2 - loupe.py}px) rotate(${-loupe.rotate}deg)`,
              }}
            />
          </div>
          <span className={styles.loupeName}>{loupe.name}</span>
        </div>
      )}
    </div>
  )
}
