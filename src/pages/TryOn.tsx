import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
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
import { drapeFor, outfitOf } from '../tryon/LookFigure'
import { FormStage } from '../tryon/FormStage'
import { FitPanel } from '../tryon/FitMode'
import { PinnedLooks } from '../tryon/PinnedLooks'
import { SketchPad } from '../tryon/SketchPad'
import { movesText } from '../tryon/drape'
import { loadData, loadFabricTile } from '../tryon/assets'
import { verdict } from '../tryon/verdict'
import { garmentById, garmentsFor, outfitId, outfitParts, withGarment } from '../tryon/garments'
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
  if (!m) return 'slip-dress'
  return garmentsFor('woman').find((g) => verdict(g, m).kind === 'good')?.id ?? 'slip-dress'
}

/**
 * "Hemp on Ruched cami top · Modal on Midi skirt", top to bottom; each material name
 * opens its page. A garment still in plain white is named on its own.
 */
function StageCaption({ parts, fabrics }: { parts: string[]; fabrics: Record<string, string | null> }) {
  const lines = [...parts].reverse().map((p) => ({ g: garmentById(p), m: fabrics[p] ? byId(fabrics[p]!) : undefined }))
  return (
    <p className={styles.caption}>
      {lines.map(({ g, m }, i) => (
        <span key={g?.id ?? i}>
          {i > 0 && <span aria-hidden="true"> · </span>}
          {m ? (
            <>
              <Link to={`/material/${m.id}`} className={styles.captionLink}>
                {m.name}
              </Link>{' '}
              on {g?.name}
            </>
          ) : (
            <>{g?.name} in plain white</>
          )}
        </span>
      ))}
    </p>
  )
}

/** /try-on: pick a garment, drop a fabric on the dress form, see it worn. */
export function TryOn() {
  const reveal = useReveal()
  const { reducedMotion } = useIntro()
  const [params, setParams] = useSearchParams()
  const compare = useCompare()
  const { wishlist } = useSaved()

  const urlMaterial = byId(params.get('material') ?? '')?.id ?? null
  const urlModel = params.get('model')
  const urlDye = DYES.find((d) => d.id && d.id === params.get('dye'))?.id ?? null
  const fit = params.get('fit') === '1'
  const [model, setModel] = useState<ModelId>(urlModel === 'man' || urlModel === 'woman' ? urlModel : 'woman')
  // the outfit on the form: one dress, or a top and/or the skirt (skirt first); each garment has its own fabric
  const [parts, setParts] = useState<string[]>(() => {
    const fromUrl = outfitParts(params.get('garment'))
    return fromUrl.length ? fromUrl : urlMaterial ? [suitedGarment(urlMaterial)] : []
  })
  const [fabrics, setFabrics] = useState<Record<string, string | null>>(() =>
    Object.fromEntries(outfitParts(params.get('garment') || (urlMaterial ? suitedGarment(urlMaterial) : '')).map((p) => [p, urlMaterial])),
  )
  // the garment picked or dressed most recently: a tapped fabric goes onto it
  const [active, setActive] = useState<string | null>(() => parts[parts.length - 1] ?? null)
  const [dye, setDye] = useState<string | null>(urlDye)
  const openSave = useSaveToProjects()
  const [motionNote, setMotionNote] = useState<string | null>(null)
  const [comparing, setComparing] = useState(false)
  const [sway, setSway] = useState(0)
  const swayAnim = useRef(0)
  const [fitPick, setFitPick] = useState<string | null>(null)
  const { pins, pin, unpin } = usePins()
  const [picked, setPicked] = useState<Look[]>([])

  const fabric = active ? fabrics[active] ?? null : null
  const garment = outfitId(parts)

  // keep the address shareable
  useEffect(() => {
    const next = new URLSearchParams(params)
    if (fabric) next.set('material', fabric)
    else next.delete('material')
    if (garment) next.set('garment', garment)
    else next.delete('garment')
    if (next.toString() !== params.toString()) setParams(next, { replace: true })
  }, [fabric, garment, params, setParams])

  useEffect(() => () => cancelAnimationFrame(swayAnim.current), [])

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

  // fetch every listed fabric's tile ahead of time, so a tap shows it at once
  useEffect(() => {
    loadData().then(
      ({ fabrics: f }) => items.forEach((m) => f.materials[m.id] && void loadFabricTile(f.materials[m.id]).catch(() => undefined)),
      () => undefined,
    )
  }, [items])

  const outfitFabrics = Object.fromEntries(parts.map((p) => [p, fabrics[p] ?? null]))
  const look: Look = { garment, fabric, dye, model, ...(parts.length > 1 ? { parts: outfitFabrics } : {}) }
  const material = fabric ? byId(fabric) ?? null : null
  const g = garmentById(active)

  /** A fabric goes onto the garment under the drop point, else the garment picked last. */
  const apply = useCallback(
    (id: string, onto?: string | null) => {
      let target = onto && parts.includes(onto) ? onto : active && parts.includes(active) ? active : parts[parts.length - 1]
      if (!target) {
        target = suitedGarment(id)
        setParts([target])
      }
      setFabrics((f) => ({ ...f, [target!]: id }))
      setActive(target)
      setMotionNote(null)
    },
    [parts, active],
  )

  /** Picking a worn garment takes it off; a new one keeps the fabric you were trying. */
  const pickGarment = (id: string) => {
    setMotionNote(null)
    if (parts.includes(id)) {
      const next = parts.filter((p) => p !== id)
      setParts(next)
      setActive(next[next.length - 1] ?? null)
      return
    }
    setParts(withGarment(parts, id))
    setFabrics((f) => ({ ...f, [id]: f[id] ?? fabric }))
    setActive(id)
  }

  const letItMove = () => {
    const drape = drapeFor(fabric)
    const name = material?.name ?? 'The garment'
    if (reducedMotion) {
      setMotionNote(movesText(name, drape))
      return
    }
    // a damped swing of the hems, pivoting at each garment's top
    cancelAnimationFrame(swayAnim.current)
    const A = 16 * drape.swing
    const start = performance.now()
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / drape.swingMs)
      const damp = Math.exp(-2.6 * t) * (1 - t)
      setSway(A * damp * Math.sin(2 * Math.PI * 1.5 * t))
      if (t < 1) swayAnim.current = requestAnimationFrame(tick)
    }
    swayAnim.current = requestAnimationFrame(tick)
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
                onClick={() => setModel(w.id)}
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
          <FormStage
            outfit={outfitOf(look)}
            ready={ready}
            onDropFabric={apply}
            fit={fit && ready}
            fitGarment={fitPick && parts.includes(fitPick) ? fitPick : active}
            sway={sway}
            label={
              parts.length
                ? `Dress form wearing ${garmentById(garment)?.name.toLowerCase()}${material ? ` in ${material.name}` : ''}`
                : 'Bare dress form'
            }
          />
          {ready && parts.length > 0 && <StageCaption parts={parts} fabrics={outfitFabrics} />}
          {fit && ready && (
            <FitPanel
              garments={parts}
              active={fitPick && parts.includes(fitPick) ? fitPick : active}
              onActive={setFitPick}
            />
          )}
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
          <GarmentRail garments={garmentsFor(model)} active={parts} onPick={pickGarment} project={null} />
          {pins.length > 0 && (
            <PinnedLooks
              pins={pins}
              picked={pair}
              onOpen={(l) => {
                const o = outfitOf(l)
                setParts(o.parts)
                setFabrics((f) => ({ ...f, ...o.fabrics }))
                setActive(o.parts[o.parts.length - 1] ?? null)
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
