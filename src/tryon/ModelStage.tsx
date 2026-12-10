import { useState, type RefObject } from 'react'
import { PearlPin } from '../components/PearlPin/PearlPin'
import { byId } from '../data/materials'
import { garmentById } from './garments'
import { LookFigure } from './LookFigure'
import type { Look } from './looks'
import { MODELS, useImagesExist } from './manifest'
import styles from './ModelStage.module.css'

export const DRAG_TYPE = 'application/x-mf-material'

type Props = {
  look: Look
  view: 'front' | 'back'
  onView: (v: 'front' | 'back') => void
  debug: boolean
  svgRef: RefObject<SVGSVGElement>
  onDropFabric: (id: string) => void
}

/** The model in a studio arch; fabrics can be dropped onto it. */
export function ModelStage({ look, view, onView, debug, svgRef, onDropFabric }: Props) {
  const model = MODELS[look.model]
  const [over, setOver] = useState(false)
  const hasBack = useImagesExist(model.ready ? [model.base_back] : [])
  const garment = garmentById(look.garment)
  const fabric = look.fabric ? byId(look.fabric) : null
  const label = model.ready
    ? `Model wearing ${garment?.name.toLowerCase() ?? 'the base outfit'}${fabric ? ` in ${fabric.name}` : ''}`
    : 'Menswear model coming soon'

  const flip = () => onView(view === 'front' ? 'back' : 'front')

  return (
    <div
      className={`${styles.arch} ${over ? styles.over : ''}`}
      onDragOver={(e) => {
        if (!model.ready || !e.dataTransfer.types.includes(DRAG_TYPE)) return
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
        if (id) {
          e.preventDefault()
          onDropFabric(id)
        }
      }}
    >
      <span className={styles.pearl} aria-hidden="true">
        <PearlPin size={13} needle={0} />
      </span>
      {model.ready ? (
        <>
          {view === 'back' && hasBack ? (
            <img className={styles.back} src={model.base_back} alt="Model, back view" />
          ) : (
            <LookFigure ref={svgRef} look={look} debug={debug} className={styles.figure} title={label} />
          )}
          {view === 'back' && !hasBack && (
            <p className={styles.backNote} role="status">
              back view coming soon
            </p>
          )}
          <button type="button" className={`${styles.arrow} ${styles.prev}`} onClick={flip} aria-label="Show the other side">
            ‹
          </button>
          <button type="button" className={`${styles.arrow} ${styles.next}`} onClick={flip} aria-label="Show the other side">
            ›
          </button>
          <span className="visually-hidden" aria-live="polite">
            {view === 'front' ? 'front view' : 'back view'}
          </span>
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
