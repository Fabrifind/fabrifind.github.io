import { AnimatePresence, motion } from 'framer-motion'
import { forwardRef, useMemo } from 'react'
import { byId } from '../data/materials'
import { weaveOf } from '../fabric/texture'
import { useIntro } from '../intro/IntroProvider'
import { DrawnGarment } from './DrawnGarment'
import { PhotoGarment } from './PhotoGarment'
import { TOILE } from './fabricTile'
import { TOILE_STIFFNESS, drapeOf, type Drape } from './drape'
import { garmentById, type GarmentDef } from './garments'
import { WOMAN, debugPoints } from './landmarks'
import { dyeColor, type Look } from './looks'
import { MODELS, PHOTO, garmentPhoto, useImagesExist } from './manifest'

/** The part of the photo the arch shows: her full height, feet included. */
export const CROP = { x: 172, y: 40, w: 680, h: 1490 }

export function drapeFor(fabric: string | null): Drape {
  const stiffness = (fabric ? byId(fabric)?.drapeSketch?.stiffness : undefined) ?? TOILE_STIFFNESS
  return drapeOf(stiffness, weaveOf(fabric ?? TOILE).sheen)
}

type Props = {
  look: Look
  /** show the landmark dots ("D") */
  debug?: boolean
  /** viewBox; defaults to the arch crop */
  crop?: typeof CROP
  className?: string
  title?: string
}

/** The model wearing a look: photo, garment, her hands over it, then sleeves. */
export const LookFigure = forwardRef<SVGSVGElement, Props>(function LookFigure(
  { look, debug = false, crop = CROP, className, title },
  ref,
) {
  const { reducedMotion } = useIntro()
  const model = MODELS[look.model]
  const garment = garmentById(look.garment)
  const key = `${look.garment}|${look.fabric}|${look.dye}`
  return (
    <svg
      ref={ref}
      className={className}
      viewBox={`${crop.x} ${crop.y} ${crop.w} ${crop.h}`}
      preserveAspectRatio="xMidYMax slice"
      role="img"
      aria-label={title}
    >
      <image href={model.base_front} width={PHOTO.w} height={PHOTO.h} />
      <AnimatePresence initial={false}>
        {garment && (look.fabric || garment.id !== 'base') && (
          <motion.g
            key={key}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.4, ease: 'easeInOut' }}
          >
            <Dressed garment={garment} look={look} />
          </motion.g>
        )}
      </AnimatePresence>
      {debug && <Landmarks />}
    </svg>
  )
})

function Dressed({ garment, look }: { garment: GarmentDef; look: Look }) {
  const model = MODELS[look.model]
  const photo = garmentPhoto(look.model, garment.id)
  const hasPhoto = useImagesExist([photo.front, photo.mask])
  const drape = useMemo(() => drapeFor(look.fabric), [look.fabric])
  const dye = dyeColor(look.dye)
  if (hasPhoto) {
    return <PhotoGarment garment={garment} fabric={look.fabric} dye={dye} drape={drape} {...photo} />
  }
  const common = { garment, fabric: look.fabric, dye, drape, landmarks: WOMAN }
  return (
    <>
      <DrawnGarment {...common} layer="body" />
      {model.arms && (
        <image
          href={model.arms.src}
          x={model.arms.x}
          y={model.arms.y}
          width={model.arms.w}
          height={model.arms.h}
        />
      )}
      <DrawnGarment {...common} layer="sleeve" />
    </>
  )
}

function Landmarks() {
  return (
    <g aria-hidden="true" style={{ pointerEvents: 'none' }}>
      {debugPoints(WOMAN).map(({ name, p }) => (
        <g key={name}>
          <circle cx={p[0]} cy={p[1]} r="4.5" fill="var(--debug-dot)" stroke="var(--white)" strokeWidth="1.5" />
          <text x={p[0] + 7} y={p[1] + 3} fontSize="10" fill="var(--debug-label)" fontFamily="var(--font-ui)">
            {name}
          </text>
        </g>
      ))}
    </g>
  )
}
