import { useRef, useState } from 'react'
import { PearlPin } from '../components/PearlPin/PearlPin'
import { FitDots } from './FitMode'
import { garmentAt } from './render'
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

/** The dress form in the studio arch, wearing the outfit; fabrics can be dropped onto it. */
export function FormStage({ outfit, ready, onDropFabric, fit, fitGarment, sway, label }: Props) {
  const [over, setOver] = useState(false)
  const arch = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const scene = useScene(outfit)
  const { layout, size } = useStageCanvas(canvas, ready ? scene : null, sway)

  const pointIn = (e: { clientX: number; clientY: number }) => {
    const r = arch.current!.getBoundingClientRect()
    return [e.clientX - r.left, e.clientY - r.top] as const
  }

  return (
    <div
      ref={arch}
      className={`${styles.arch} ${over ? styles.over : ''}`}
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
  )
}
