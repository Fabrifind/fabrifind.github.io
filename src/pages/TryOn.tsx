import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useCompare } from '../compare/CompareContext'
import { byId, materials } from '../data/materials'
import { useIntro } from '../intro/IntroProvider'
import { useReveal } from '../intro/reveal'
import { useSaved } from '../saved/SavedContext'
import { CompareLooks } from '../tryon/CompareLooks'
import { FabricList, type Source } from '../tryon/FabricList'
import { FitNote } from '../tryon/FitNote'
import { GarmentRail } from '../tryon/GarmentRail'
import { drapeFor } from '../tryon/LookFigure'
import { ModelStage } from '../tryon/ModelStage'
import { PinnedLooks } from '../tryon/PinnedLooks'
import { SketchPad } from '../tryon/SketchPad'
import { movesText } from '../tryon/drape'
import { preloadTile } from '../tryon/fabricTile'
import { verdict } from '../tryon/verdict'
import { garmentById, garmentsFor } from '../tryon/garments'
import { DYES, dyeName, sameLook, usePins, type Look } from '../tryon/looks'
import { useSaveToProjects } from '../projects/ProjectsContext'
import type { ModelId } from '../tryon/manifest'
import navStyles from '../components/Nav/Nav.module.css'
import styles from './TryOn.module.css'

const MODEL_WORDS: { id: ModelId; label: string }[] = [
  { id: 'woman', label: 'Womenswear' },
  { id: 'man', label: 'Menswear' },
]

/** First garment the fabric is a good match for, so a "try it on" link opens on something that suits it. */
function suitedGarment(fabricId: string | null) {
  const m = fabricId ? byId(fabricId) : null
  if (!m) return 'base'
  return garmentsFor('woman').find((g) => g.id !== 'base' && verdict(g, m).kind === 'good')?.id ?? 'slip-dress'
}

/** /try-on: pick a garment, drop a fabric on the model, see it worn. */
export function TryOn() {
  const reveal = useReveal()
  const { reducedMotion } = useIntro()
  const [params, setParams] = useSearchParams()
  const compare = useCompare()
  const { wishlist } = useSaved()

  const urlMaterial = byId(params.get('material') ?? '')?.id ?? null
  const urlGarment = garmentById(params.get('garment'))
  const urlModel = params.get('model')
  const urlDye = DYES.find((d) => d.id && d.id === params.get('dye'))?.id ?? null
  const [model, setModel] = useState<ModelId>(urlModel === 'man' || urlModel === 'woman' ? urlModel : 'woman')
  const [view, setView] = useState<'front' | 'back'>('front')
  const [fabric, setFabric] = useState<string | null>(urlMaterial)
  const [garment, setGarment] = useState<string>(
    urlGarment && urlGarment.model === (urlModel === 'man' ? 'man' : 'woman') ? urlGarment.id : suitedGarment(urlMaterial),
  )
  const [dye, setDye] = useState<string | null>(urlDye)
  const openSave = useSaveToProjects()
  const [motionNote, setMotionNote] = useState<string | null>(null)
  const [comparing, setComparing] = useState(false)
  const [debug, setDebug] = useState(false)
  const svgRef = useRef<SVGSVGElement>(null)
  const { pins, pin, unpin } = usePins()
  const [picked, setPicked] = useState<Look[]>([])

  // keep the address shareable
  useEffect(() => {
    const next = new URLSearchParams(params)
    if (fabric) next.set('material', fabric)
    else next.delete('material')
    if (garment !== 'base') next.set('garment', garment)
    else next.delete('garment')
    if (next.toString() !== params.toString()) setParams(next, { replace: true })
  }, [fabric, garment, params, setParams])

  // hidden landmark overlay for tuning: press D
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable) return
      if (e.key === 'd' || e.key === 'D') setDebug((v) => !v)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // shortlist: the compare tray plus whatever the link brought in
  const shortlist = useMemo(
    () => [...new Set([...(urlMaterial ? [urlMaterial] : []), ...compare.ids])],
    [urlMaterial, compare.ids],
  )
  const [source, setSource] = useState<Source>(() => (shortlist.length ? 'shortlist' : 'all'))
  const items = useMemo(() => {
    const ids = source === 'shortlist' ? shortlist : source === 'wishlist' ? wishlist : materials.map((m) => m.id)
    return ids.flatMap((id) => byId(id) ?? [])
  }, [source, shortlist, wishlist])

  // render every listed fabric's cloth ahead of time, so a tap shows it at once
  useEffect(() => {
    items.forEach((m) => void preloadTile(m.id).catch(() => undefined))
  }, [items])

  const look: Look = { garment, fabric, dye, model }
  const material = fabric ? byId(fabric) ?? null : null
  const g = garmentById(garment)

  const apply = useCallback((id: string) => {
    setFabric(id)
    setMotionNote(null)
  }, [])

  const pickGarment = (id: string) => {
    setGarment(id)
    setView('front')
    setMotionNote(null)
  }

  const letItMove = () => {
    const drape = drapeFor(fabric)
    const name = material?.name ?? 'The toile'
    if (reducedMotion) {
      setMotionNote(movesText(name, drape))
      return
    }
    const els = svgRef.current?.querySelectorAll<SVGGElement>('[data-sway]') ?? []
    const A = 3.4 * drape.swing
    const frames: Keyframe[] = []
    const N = 36
    for (let i = 0; i <= N; i++) {
      const t = i / N
      const damp = Math.exp(-2.6 * t) * (1 - t)
      const s = Math.sin(2 * Math.PI * 1.5 * t)
      const lag = Math.sin(2 * Math.PI * 1.5 * t - 0.7)
      frames.push({ transform: `translateX(${(A * 2.2 * damp * lag).toFixed(2)}px) skewX(${(A * damp * s).toFixed(3)}deg)` })
    }
    els.forEach((el) => el.animate(frames, { duration: drape.swingMs, easing: 'cubic-bezier(0.33, 0, 0.2, 1)' }))
  }

  const pinned = pins.some((p) => sameLook(p, look))
  const pinLook = () => {
    if (!model || model !== 'woman') return
    pinned ? unpin(look) : pin(look)
  }

  const save = (from: HTMLElement) => openSave({ kind: 'look', look }, from)

  // the two looks to compare: the ones picked on the polaroids, or the last two pinned
  const pair = (picked.length === 2 ? picked : pins.slice(-2)).filter((l) => pins.some((p) => sameLook(p, l)))
  const togglePick = (l: Look) =>
    setPicked((cur) =>
      cur.some((x) => sameLook(x, l)) ? cur.filter((x) => !sameLook(x, l)) : [...cur, l].slice(-2),
    )

  const ready = model === 'woman'

  return (
    <section className={styles.page}>
      <motion.header className={styles.titleRow} {...reveal(0, { y: 8 })}>
        <div>
          <h1 className={styles.title}>Try It On</h1>
          <p className={styles.script}>see the fabric worn</p>
        </div>
        <div className={navStyles.modes} role="group" aria-label="Model">
          {MODEL_WORDS.map((w, i) => (
            <span key={w.id} className={navStyles.modeItem}>
              {i > 0 && (
                <span className={navStyles.modeDot} aria-hidden="true">
                  ·
                </span>
              )}
              <button
                type="button"
                className={navStyles.mode}
                aria-pressed={model === w.id}
                onClick={() => {
                  setModel(w.id)
                  setView('front')
                }}
              >
                {w.label}
              </button>
            </span>
          ))}
        </div>
      </motion.header>

      <div className={styles.grid}>
        <motion.div className={styles.fabrics} {...reveal(1, { y: 8 })}>
          <FabricList source={source} onSource={setSource} items={items} selected={fabric} onApply={apply} />
        </motion.div>

        <motion.div className={styles.stage} {...reveal(1, { y: 8 })}>
          <ModelStage look={look} view={view} onView={setView} debug={debug} svgRef={svgRef} onDropFabric={apply} />
          {ready && (
            <>
              <div className={styles.actions}>
                <button type="button" className={styles.textButton} onClick={letItMove}>
                  let it move
                </button>
                <button type="button" className={styles.pinButton} onClick={pinLook} aria-pressed={pinned}>
                  {pinned ? 'pinned' : 'pin this look'}
                </button>
                <button
                  type="button"
                  className={styles.textButton}
                  onClick={() => setComparing(true)}
                  disabled={pins.length < 2}
                  title={pins.length < 2 ? 'pin two looks to compare them' : undefined}
                >
                  compare looks
                </button>
                <button type="button" className={styles.textButton} onClick={(e) => save(e.currentTarget)}>
                  save to my projects
                </button>
              </div>
              <div className={styles.dyes} role="radiogroup" aria-label="Dye">
                <span className={styles.dyeLabel}>dye</span>
                {DYES.map((d) => (
                  <button
                    key={d.name}
                    type="button"
                    role="radio"
                    aria-checked={dye === d.id}
                    aria-label={d.name}
                    title={d.name}
                    className={`${styles.dye} ${d.color ? '' : styles.undyed}`}
                    style={d.color ? { background: d.color } : undefined}
                    onClick={() => setDye(d.id)}
                  />
                ))}
              </div>
            </>
          )}
        </motion.div>

        <motion.div className={styles.rail} {...reveal(2, { y: 8 })}>
          <GarmentRail garments={garmentsFor(model)} active={garment} onPick={pickGarment} project={null} />
          {pins.length > 0 && (
            <PinnedLooks
              pins={pins}
              picked={pair}
              onOpen={(l) => {
                setGarment(l.garment)
                setFabric(l.fabric)
                setDye(l.dye)
                setModel(l.model)
              }}
              onRemove={unpin}
              onPick={togglePick}
            />
          )}
        </motion.div>

        <motion.aside className={styles.side} {...reveal(2, { y: 8 })}>
          <FitNote
            garment={g}
            material={ready ? material : null}
            motionNote={motionNote}
            dyeName={dye ? dyeName(dye) : null}
          />
          <SketchPad fabric={fabric} />
        </motion.aside>
      </div>

      {comparing && pair.length === 2 && <CompareLooks looks={pair} onClose={() => setComparing(false)} />}
    </section>
  )
}
