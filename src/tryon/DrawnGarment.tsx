import { useId, useMemo } from 'react'
import { weaveOf } from '../fabric/texture'
import { TILE, TOILE, useFabricTile } from './fabricTile'
import type { Drape } from './drape'
import type { GarmentDef, Piece } from './garments'
import { lerp } from './geometry'
import type { Landmarks } from './landmarks'

// Shadows take a deep warm brown so pale cloth doesn't turn grey or lilac.
const SHADOW = 'var(--garment-shadow)'
const LIGHT = 'var(--paper)'

type Props = {
  garment: GarmentDef
  /** null = the plain toile, before any fabric is applied */
  fabric: string | null
  dye: string | null
  drape: Drape
  landmarks: Landmarks
  layer: 'body' | 'sleeve'
}

/** Rough box around a path, from its numbers (good enough for filter regions). */
function bbox(d: string) {
  const n = d.match(/-?\d+(\.\d+)?/g)?.map(Number) ?? []
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (let i = 0; i + 1 < n.length; i += 2) {
    x0 = Math.min(x0, n[i])
    x1 = Math.max(x1, n[i])
    y0 = Math.min(y0, n[i + 1])
    y1 = Math.max(y1, n[i + 1])
  }
  const pad = 24
  return { x: x0 - pad, y: y0 - pad, w: x1 - x0 + pad * 2, h: y1 - y0 + pad * 2 }
}

/**
 * One layer of a drawn garment (method 3A): each piece filled with the cloth,
 * the weave bent slightly along the folds, then side shadows, folds,
 * highlights and seams laid over it.
 */
export function DrawnGarment({ garment, fabric, dye, drape, landmarks, layer }: Props) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const cloth = fabric ?? TOILE
  const tile = useFabricTile(cloth)
  const weave = weaveOf(cloth)
  const pieces = useMemo(
    () => (garment.build ? garment.build(landmarks, drape, `${garment.id}|${cloth}`) : []),
    [garment, landmarks, drape, cloth],
  )
  const shown = pieces.filter((p) => p.layer === layer)
  if (!shown.length) return null

  const tw = TILE.w * garment.texture
  const th = TILE.h * garment.texture
  const blur = lerp(1.2, 5.5, drape.soft)
  const still = shown.filter((p) => !p.sway)
  const moving = shown.filter((p) => p.sway)
  const ids = {
    cloth: `${uid}c`,
    bend: `${uid}b`,
    soft: `${uid}s`,
    edge: `${uid}e`,
    rim: `${uid}r`,
    drop: `${uid}d`,
    glow: `${uid}g`,
    light: `${uid}l`,
  }

  const view = (p: Piece) => <PieceView key={p.key} p={p} uid={uid} ids={ids} dye={dye} drape={drape} />

  return (
    <g>
      <defs>
        <pattern id={ids.cloth} patternUnits="userSpaceOnUse" width={tw} height={th}>
          {tile ? (
            <image href={tile} width={tw} height={th} preserveAspectRatio="none" />
          ) : (
            <rect width={tw} height={th} fill={weave.tint} />
          )}
        </pattern>
        {/* the weave bends a little with the folds: mostly sideways, slowly down the length */}
        <filter id={ids.bend} x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.02 0.0025" numOctaves="2" seed="4" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale={drape.bend} xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <filter id={ids.soft} x="-20%" y="-5%" width="140%" height="110%">
          <feGaussianBlur stdDeviation={blur} />
        </filter>
        <filter id={ids.edge} x="-20%" y="-10%" width="140%" height="120%">
          <feGaussianBlur stdDeviation="14" />
        </filter>
        <filter id={ids.rim} x="-20%" y="-10%" width="140%" height="120%">
          <feGaussianBlur stdDeviation="2.5" />
        </filter>
        <filter id={ids.drop} x="-10%" y="-10%" width="120%" height="130%">
          <feDropShadow dx="0" dy="3" stdDeviation="4" floodColor={SHADOW} floodOpacity="0.3" />
        </filter>
        <radialGradient id={ids.glow}>
          <stop offset="0" stopColor={LIGHT} stopOpacity="1" />
          <stop offset="1" stopColor={LIGHT} stopOpacity="0" />
        </radialGradient>
        {/* light from above: a touch brighter at the shoulders, deeper towards the hem */}
        <linearGradient id={ids.light} gradientUnits="userSpaceOnUse" x1="0" y1="260" x2="0" y2="1440">
          <stop offset="0" stopColor={LIGHT} stopOpacity="0.1" />
          <stop offset="0.35" stopColor={LIGHT} stopOpacity="0" />
          <stop offset="1" stopColor={SHADOW} stopOpacity="0.1" />
        </linearGradient>
      </defs>
      <g filter={`url(#${ids.drop})`}>
        {still.map(view)}
        {moving.length > 0 && (
          <g data-sway="" className="tryon-sway">
            {moving.map(view)}
          </g>
        )}
      </g>
    </g>
  )
}

type Ids = Record<'cloth' | 'bend' | 'soft' | 'edge' | 'rim' | 'drop' | 'glow' | 'light', string>

function PieceView({ p, uid, ids, dye, drape }: { p: Piece; uid: string; ids: Ids; dye: string | null; drape: Drape }) {
  const box = useMemo(() => bbox(p.d), [p.d])
  const clip = `${uid}k${p.key}`
  const rect = { x: box.x, y: box.y, width: box.w, height: box.h }
  return (
    <g>
      <clipPath id={clip}>
        <path d={p.d} />
      </clipPath>
      <g clipPath={`url(#${clip})`} style={{ isolation: 'isolate' }}>
        <rect {...rect} fill={`url(#${ids.cloth})`} filter={`url(#${ids.bend})`} />
        {dye && <rect {...rect} fill={dye} style={{ mixBlendMode: 'multiply' }} opacity="0.88" />}
        {p.shade ? <rect {...rect} fill={SHADOW} opacity={p.shade} /> : null}
        <rect {...rect} fill={`url(#${ids.light})`} />
        {/* the cloth turning away at the sides */}
        <g filter={`url(#${ids.edge})`} style={{ mixBlendMode: 'multiply' }}>
          {p.edges.map((d, i) => (
            <path key={i} d={d} fill="none" stroke={SHADOW} strokeWidth={p.edgeWidth ?? 48} opacity={0.34} />
          ))}
        </g>
        <g filter={`url(#${ids.rim})`}>
          {p.edges.map((d, i) => (
            <path key={i} d={d} fill="none" stroke={SHADOW} strokeWidth="7" opacity={0.3} />
          ))}
        </g>
        <g filter={`url(#${ids.soft})`}>
          {p.folds.map((f, i) =>
            f.kind === 'dark' ? (
              <path key={i} d={f.d} fill={SHADOW} opacity={f.o} style={{ mixBlendMode: 'multiply' }} />
            ) : (
              <path key={i} d={f.d} fill={LIGHT} opacity={f.o} style={{ mixBlendMode: 'screen' }} />
            ),
          )}
        </g>
        {p.glows.map((g, i) => (
          <ellipse
            key={i}
            cx={g.cx}
            cy={g.cy}
            rx={g.rx}
            ry={g.ry}
            fill={`url(#${ids.glow})`}
            opacity={g.o}
            style={{ mixBlendMode: 'screen' }}
          />
        ))}
      </g>
      {p.lines.map((l, i) =>
        l.kind === 'seam' ? (
          <path key={i} d={l.d} fill="none" stroke={SHADOW} strokeOpacity="0.32" strokeWidth="1.3" strokeDasharray="4 3" />
        ) : l.kind === 'edge' ? (
          <path key={i} d={l.d} fill="none" stroke={SHADOW} strokeOpacity="0.38" strokeWidth="1.6" />
        ) : (
          <g key={i} filter={drape.soft > 0.5 ? `url(#${ids.rim})` : undefined}>
            <path d={l.d} fill="none" stroke={SHADOW} strokeOpacity={lerp(0.12, 0.4, drape.t)} strokeWidth="1.6" />
            <path
              d={l.d}
              transform="translate(3 0)"
              fill="none"
              stroke={LIGHT}
              strokeOpacity={lerp(0.15, 0.45, drape.t)}
              strokeWidth="1.6"
            />
          </g>
        ),
      )}
      {p.buttons?.map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y + 1.5} r="5.5" fill={SHADOW} opacity="0.25" />
          <circle cx={x} cy={y} r="5" fill="var(--garment-button)" stroke={SHADOW} strokeOpacity="0.35" strokeWidth="0.8" />
          <circle cx={x - 1.4} cy={y - 1.4} r="1.6" fill={LIGHT} opacity="0.9" />
        </g>
      ))}
    </g>
  )
}
