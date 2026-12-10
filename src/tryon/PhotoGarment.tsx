import { useId } from 'react'
import { TILE, TOILE, useFabricTile } from './fabricTile'
import type { Drape } from './drape'
import type { GarmentDef } from './garments'
import { PHOTO } from './manifest'

type Props = {
  garment: GarmentDef
  fabric: string | null
  dye: string | null
  drape: Drape
  front: string
  mask: string
}

/**
 * Method 3B: the model photographed in the garment (plain cream), with the
 * cloth laid inside its mask. The photo's own brightness shades the cloth
 * (multiply, then a soft-light pass for highlights) and bends the weave
 * along its folds.
 */
export function PhotoGarment({ garment, fabric, dye, drape, front, mask }: Props) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const tile = useFabricTile(fabric ?? TOILE)
  const tw = TILE.w * garment.texture
  const th = TILE.h * garment.texture
  const full = { x: 0, y: 0, width: PHOTO.w, height: PHOTO.h }
  return (
    <g>
      <defs>
        <pattern id={`${uid}c`} patternUnits="userSpaceOnUse" width={tw} height={th}>
          {tile && <image href={tile} width={tw} height={th} preserveAspectRatio="none" />}
        </pattern>
        <mask id={`${uid}m`} maskUnits="userSpaceOnUse" {...full}>
          <image href={mask} {...full} />
        </mask>
        <filter id={`${uid}b`} filterUnits="userSpaceOnUse" {...full}>
          <feImage href={front} {...full} result="light" />
          <feDisplacementMap
            in="SourceGraphic"
            in2="light"
            scale={drape.bend * 1.4}
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>
      <image href={front} {...full} />
      <g mask={`url(#${uid}m)`} style={{ isolation: 'isolate' }}>
        <rect {...full} fill={`url(#${uid}c)`} filter={`url(#${uid}b)`} />
        {dye && <rect {...full} fill={dye} style={{ mixBlendMode: 'multiply' }} opacity="0.88" />}
        <image href={front} {...full} style={{ mixBlendMode: 'multiply' }} />
        <image href={front} {...full} style={{ mixBlendMode: 'soft-light' }} opacity={0.45 + drape.sheen * 0.4} />
      </g>
    </g>
  )
}
