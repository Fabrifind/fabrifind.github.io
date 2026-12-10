import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  breathabilityScore,
  byId,
  drapeText,
  evidenceCounts,
  NOT_PUBLISHED,
  orMissing,
  priceText,
  statusLegend,
  type Material,
  type Seller,
} from '../data/materials'
import { COMPARE_MAX, useCompare } from '../compare/CompareContext'
import { MODES } from '../config/modes'
import { useMode } from '../mode/ModeContext'
import { useSaved } from '../saved/SavedContext'
import { useProjects } from '../projects/ProjectsContext'
import { usePriorities } from '../discover/PrioritiesContext'
import { pickFor, readMaking, type Pick } from '../compare/pick'
import { PickStrip } from '../compare/PickStrip'
import { smallestShort } from '../material/profile'
import type { GarmentDef } from '../tryon/garments'
import { PageHeading } from '../components/PageHeading/PageHeading'
import { FabricSwatch } from '../components/FabricSwatch/FabricSwatch'
import { PearlPin } from '../components/PearlPin/PearlPin'
import { EvidenceStamp } from '../components/EvidenceStamp/EvidenceStamp'
import styles from './Compare.module.css'

const COUNT_WORD = ['no materials', 'one material', 'two materials', 'three materials']
const LEAVE_MS = 380

/* ─────────────────────────── values and highlights ─────────────────────────── */

/** The first "0.5 m" style quantity in a text, in metres; null when there isn't one. */
function metres(text: string | null | undefined) {
  const hit = text?.match(/(\d+(?:\.\d+)?)\s*m\b/i)
  return hit ? Number(hit[1]) : null
}

/** "1 m (retail sellers)" → "1 m"; "Finished pieces only (…)" → "finished pieces only". */
const smallestText = (m: Material) => smallestShort(m) ?? NOT_PUBLISHED

/** Indexes of the best value in a row, only when at least two values exist and they differ. */
function best(values: (number | null)[], pick: 'min' | 'max') {
  const nums = values.filter((v): v is number => v != null)
  if (nums.length < 2 || nums.every((v) => v === nums[0])) return new Set<number>()
  const target = pick === 'min' ? Math.min(...nums) : Math.max(...nums)
  return new Set(values.flatMap((v, i) => (v === target ? [i] : [])))
}

/** The seller with the smallest measurable cut; otherwise the first seller; null when none. */
function sampleSeller(m: Material): Seller | null {
  if (!m.sourcing.length) return null
  let pick: Seller | null = null
  let low = Infinity
  for (const s of m.sourcing) {
    const q = metres(s.smallestCut)
    if (q != null && q < low) {
      low = q
      pick = s
    }
  }
  return pick ?? m.sourcing[0]
}

/* ─────────────────────────── the deckled edge ─────────────────────────── */

function rng(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** A slightly torn outline: a random walk a few pixels in from each edge, same seed every time. */
function deckle(w: number, h: number) {
  const r = rng(1107)
  const DEPTH = 5
  let d = DEPTH / 2
  const bite = () => {
    d = Math.min(DEPTH, Math.max(0, d + (r() - 0.5) * 1.9))
    return d
  }
  const pts: string[] = []
  const walk = (len: number, at: (t: number, b: number) => [number, number]) => {
    for (let t = 0; t < len; t += 7 + r() * 9) pts.push(at(t, bite()).map((v) => `${v.toFixed(1)}px`).join(' '))
  }
  walk(w, (t, b) => [t, b])
  walk(h, (t, b) => [w - b, t])
  walk(w, (t, b) => [w - t, h - b])
  walk(h, (t, b) => [b, h - t])
  return `polygon(${pts.join(', ')})`
}

function useDeckle() {
  const ref = useRef<HTMLDivElement>(null)
  const [clip, setClip] = useState<string>()
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    let last = ''
    const update = () => {
      const w = Math.round(el.offsetWidth)
      const h = Math.round(el.offsetHeight)
      const key = `${w}x${h}`
      if (key !== last && w && h) {
        last = key
        setClip(deckle(w, h))
      }
    }
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return { ref, clip }
}

/* ─────────────────────────── the brass clip ─────────────────────────── */

function BulldogClip() {
  return (
    <svg className={styles.clip} viewBox="0 0 168 112" aria-hidden="true" focusable="false">
      <defs>
        {/* brass sheen: darker at the ends, light across the middle */}
        <linearGradient id="brass-bar" gradientUnits="userSpaceOnUse" x1="14" y1="0" x2="154" y2="0">
          <stop offset="0" stopColor="var(--brass-dark)" />
          <stop offset="0.28" stopColor="var(--brass-warm)" />
          <stop offset="0.52" stopColor="var(--brass-shine)" />
          <stop offset="0.78" stopColor="var(--brass-warm)" />
          <stop offset="1" stopColor="var(--brass-dark)" />
        </linearGradient>
        <linearGradient id="brass-tab" gradientUnits="userSpaceOnUse" x1="66" y1="0" x2="102" y2="0">
          <stop offset="0" stopColor="var(--brass-rim)" />
          <stop offset="0.5" stopColor="var(--brass-rim-light)" />
          <stop offset="1" stopColor="var(--brass-rim)" />
        </linearGradient>
        <linearGradient id="brass-tab-shade" gradientUnits="userSpaceOnUse" x1="0" y1="14" x2="0" y2="50">
          <stop offset="0" stopColor="var(--brass-light)" stopOpacity="0.35" />
          <stop offset="1" stopColor="var(--brass-shadow)" stopOpacity="0.3" />
        </linearGradient>
        <linearGradient id="brass-bar-shade" gradientUnits="userSpaceOnUse" x1="0" y1="50" x2="0" y2="82">
          <stop offset="0" stopColor="var(--brass-glint)" stopOpacity="0.35" />
          <stop offset="0.72" stopColor="var(--brass-glint)" stopOpacity="0" />
          <stop offset="0.76" stopColor="var(--brass-shadow)" stopOpacity="0.22" />
          <stop offset="1" stopColor="var(--brass-shadow)" stopOpacity="0.3" />
        </linearGradient>
      </defs>
      {/* the hanger tab with its hole */}
      <path d="M66 52 V24 Q66 14 76 14 H92 Q102 14 102 24 V52 Z" fill="url(#brass-tab)" />
      <path d="M66 52 V24 Q66 14 76 14 H92 Q102 14 102 24 V52 Z" fill="url(#brass-tab-shade)" />
      <circle cx="84" cy="26" r="6.4" fill="rgba(var(--brass-hole-rgb), 0.55)" />
      <circle cx="84" cy="26.4" r="5.2" fill="var(--paper)" />
      {/* the wide bar */}
      <rect x="14" y="50" width="140" height="32" rx="5" fill="url(#brass-bar)" />
      <rect x="14" y="50" width="140" height="32" rx="5" fill="url(#brass-bar-shade)" />
      {/* highlight line near the top */}
      <path d="M21 55.5 H147" stroke="rgba(var(--brass-line-rgb), 0.85)" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  )
}

/* ─────────────────────────── page ─────────────────────────── */

/** The chosen materials on one clipboard sheet: photos on top, a printed comparison table below. */
export function Compare() {
  const [params, setParams] = useSearchParams()
  const compare = useCompare()
  const reduced = useReducedMotion()
  const { ref: paperRef, clip } = useDeckle()
  const countRef = useRef<HTMLParagraphElement>(null)

  const urlIds = params.get('ids')
  const chosen = useMemo(
    () =>
      (urlIds?.split(',') ?? compare.ids)
        .map(byId)
        .filter((m): m is Material => !!m)
        .slice(0, COMPARE_MAX),
    [urlIds, compare.ids],
  )

  const [leaving, setLeaving] = useState<string | null>(null)
  const timer = useRef<number>()
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const drop = useCallback(
    (id: string) => {
      compare.remove(id)
      if (urlIds != null) {
        const next = new URLSearchParams(params)
        const rest = urlIds.split(',').filter((x) => x && x !== id)
        if (rest.length) next.set('ids', rest.join(','))
        else next.delete('ids')
        setParams(next, { replace: true })
      }
      setLeaving(null)
      countRef.current?.focus()
    },
    [compare, urlIds, params, setParams],
  )

  const removeColumn = (id: string) => {
    if (leaving) return
    if (reduced) return drop(id)
    setLeaving(id)
    timer.current = window.setTimeout(() => drop(id), LEAVE_MS)
  }

  // "+ save to my projects" opens the "Save to which chapter?" card
  const { openSave, chapters } = useProjects()
  const saveToProjects = (m: Material, from?: HTMLElement) => openSave({ kind: 'material', materialId: m.id }, from)
  const savedIds = useMemo(
    () => chapters.flatMap((c) => c.items.flatMap((i) => (i.type === 'material' ? [i.materialId] : []))),
    [chapters],
  )

  const shown = chosen.filter((m) => m.id !== leaving).length

  // Fabrifind's pick: worked out over the columns that are staying, live with the sliders
  const { priorities, custom } = usePriorities()
  const { mode } = useMode()
  // the current chapter's garments: one is used as it is; several become chips to choose from
  const [forGarment, setForGarment] = useState<string | null>(null)
  const making = useMemo(() => readMaking(forGarment), [forGarment])
  const pick = useMemo(
    () => pickFor(chosen.filter((m) => m.id !== leaving), priorities, mode, making, custom),
    [chosen, leaving, priorities, mode, making, custom],
  )

  return (
    <section className={styles.page} aria-labelledby="compare-title">
      <PageHeading id="compare-title" as="h1" script="side by side" title="Compare" />
      <p className={styles.intro}>the materials you pinned, on one sheet</p>

      <div className={styles.board}>
        <BulldogClip />
        <div className={styles.shadow}>
          <div ref={paperRef} className={styles.paper} style={{ clipPath: clip }}>
            {chosen.length === 0 ? (
              <Empty />
            ) : (
              <>
                {/* no visible sheet heading; screen readers still hear the count, and focus lands here after a removal */}
                <p ref={countRef} className="visually-hidden" tabIndex={-1} aria-live="polite">
                  comparing {COUNT_WORD[shown]}
                </p>
                <Sheet
                  materials={chosen}
                  pick={pick}
                  leaving={leaving}
                  reduced={!!reduced}
                  onRemove={removeColumn}
                  onSave={saveToProjects}
                  savedIds={savedIds}
                  garments={making.options}
                  forGarment={forGarment}
                  onGarment={setForGarment}
                />
                {chosen.length >= 2 && (
                  <>
                    <p className={styles.footnote}>
                      <span className={styles.mark}>Highlighted</span> values are the strongest in their row.
                    </p>
                    <Link
                      className={styles.together}
                      to={`/try-on?material=${chosen[0].id}&materials=${chosen.map((m) => m.id).join(',')}`}
                      onClick={() => chosen.forEach((m) => compare.add(m.id))}
                    >
                      try them side by side <span aria-hidden="true">→</span>
                    </Link>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      </div>

    </section>
  )
}

function Empty() {
  return (
    <div className={styles.empty}>
      <p className={styles.comparing}>nothing pinned yet</p>
      <p className={styles.emptyLine}>add up to three materials from the library or your results</p>
      <Link className={`${styles.pill} ${styles.filled}`} to="/library">
        open the swatch library <span aria-hidden="true">→</span>
      </Link>
    </div>
  )
}

/* ─────────────────────────── the table ─────────────────────────── */

type SheetProps = {
  materials: Material[]
  pick: Pick | null
  leaving: string | null
  reduced: boolean
  onRemove: (id: string) => void
  onSave: (m: Material, from?: HTMLElement) => void
  savedIds: string[]
  /** the current chapter's garments, when it has several, for the pick's "for:" chips */
  garments: GarmentDef[]
  forGarment: string | null
  onGarment: (id: string | null) => void
}

type CellProps = { m: Material; out: boolean; reduced: boolean; children: ReactNode; head?: boolean; share?: number }

/** One material's cell; a leaving column fades, then folds its width away. */
function Cell({ m, out, reduced, children, head = false, share }: CellProps) {
  const Tag = head ? 'th' : 'td'
  return (
    <Tag
      className={`${head ? styles.colHead : styles.cell} ${out ? styles.out : ''}`}
      {...(head ? { scope: 'col', abbr: m.name } : {})}
      style={head && share ? { width: out ? 0 : `${100 / share}%` } : undefined}
    >
      <motion.div
        className={styles.inner}
        initial={false}
        animate={out && !reduced ? { opacity: 0, width: 0 } : { opacity: 1, width: 'auto' }}
        transition={{
          opacity: { duration: 0.18 },
          width: { duration: 0.32, delay: 0.06, ease: [0.22, 1, 0.36, 1] },
        }}
      >
        {children}
      </motion.div>
    </Tag>
  )
}

/** The dashed "add another material" column shown next to a single material. */
function AddCell({ head = false, last = false }: { head?: boolean; last?: boolean }) {
  return (
    <td className={`${styles.addCol} ${head ? styles.addHead : ''} ${last ? styles.addLast : ''}`}>
      {head && (
        <Link to="/library" className={styles.addLink}>
          <span className={styles.addPlus} aria-hidden="true">
            +
          </span>
          add another material
        </Link>
      )}
    </td>
  )
}

function Sheet({ materials, pick, leaving, reduced, onRemove, onSave, savedIds, garments, forGarment, onGarment }: SheetProps) {
  const { mode } = useMode()
  const { inBag, addToBag } = useSaved()
  const action = MODES[mode].primaryAction

  // highlights are worked out over the columns that are staying
  const staying = materials.map((m) => m.id !== leaving)
  const only = <T,>(vals: (T | null)[]) => vals.map((v, i) => (staying[i] ? v : null))
  const lowPrice = best(only(materials.map((m) => m.lenses.practical.priceINRPerMetre?.min ?? null)), 'min')
  const airy = best(only(materials.map(breathabilityScore)), 'max')
  const smallest = best(only(materials.map((m) => metres(m.lenses.practical.smallestBuy))), 'min')

  const addSlot = materials.length === 1
  const columns = staying.filter(Boolean).length + (addSlot ? 1 : 0)

  const value = (text: string, marked: boolean) => {
    const missing = text === NOT_PUBLISHED
    return (
      <span className={`${styles.value} ${missing ? styles.missing : ''}`}>
        {marked && !missing ? <span className={styles.mark}>{text}</span> : text}
      </span>
    )
  }

  const row = (label: string, render: (m: Material, i: number) => ReactNode) => (
    <tr>
      <th scope="row" className={styles.rowHead}>
        [{label}]
      </th>
      {materials.map((m, i) => (
        <Cell key={m.id} m={m} out={m.id === leaving} reduced={reduced}>
          {render(m, i)}
        </Cell>
      ))}
      {addSlot && <AddCell />}
    </tr>
  )

  return (
    <div className={styles.scroller} tabIndex={0} role="region" aria-label="Comparison table">
      <table className={styles.table} data-cols={materials.length + (addSlot ? 1 : 0)}>
        <caption className="visually-hidden">Materials compared side by side</caption>
        <thead>
          <tr>
            <td className={styles.corner} />
            {materials.map((m) => (
              <Cell key={m.id} m={m} out={m.id === leaving} reduced={reduced} head share={columns}>
                <div className={styles.photo}>
                  <PearlPin className={styles.pin} size={16} needle={9} />
                  {/* the ribbon leaves the old column at once and slides in on the new one */}
                  {pick?.material.id === m.id && (
                    <motion.span
                      key={`ribbon-${m.id}`}
                      className={styles.ribbon}
                      initial={reduced ? false : { opacity: 0, x: -12 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: reduced ? 0 : 0.3, ease: [0.22, 1, 0.36, 1] }}
                    >
                      Fabrifind’s pick
                    </motion.span>
                  )}
                  <FabricSwatch id={m.id} className={styles.cloth} />
                  <button
                    type="button"
                    className={styles.remove}
                    aria-label={`Remove ${m.name} from compare`}
                    onClick={() => onRemove(m.id)}
                  >
                    <span aria-hidden="true">×</span>
                  </button>
                </div>
                <Link to={`/material/${m.id}`} className={styles.name}>
                  {m.name}
                </Link>
                <p className={styles.lead}>{m.leadLine}</p>
              </Cell>
            ))}
            {addSlot && <AddCell head />}
          </tr>
        </thead>
        <tbody>
          {row('drape', (m) => {
            const s = m.drapeSketch?.stiffness
            return (
              <>
                {value(drapeText(m), false)}
                {s != null && (
                  <span className={styles.scale} aria-hidden="true">
                    <span className={styles.track}>
                      <span className={styles.dot} style={{ left: `${Math.min(1, Math.max(0, s / 0.6)) * 100}%` }} />
                    </span>
                    <span className={styles.ends}>
                      <span>fluid</span>
                      <span>structured</span>
                    </span>
                  </span>
                )}
              </>
            )
          })}
          {row('breathability', (m, i) => value(orMissing(m.lenses.basic.breathability), airy.has(i)))}
          {row('price / m', (m, i) => value(priceText(m), lowPrice.has(i)))}
          {row('smallest buy', (m, i) => value(smallestText(m), smallest.has(i)))}
          {row('sustainability', (m) => {
            const counts = evidenceCounts(m)
            if (!counts.length) return value(NOT_PUBLISHED, false)
            return (
              <ul className={styles.stamps}>
                {counts.map((c) => (
                  <li key={c.status} title={`${c.status}: ${statusLegend[c.status]}`}>
                    <EvidenceStamp status={c.status} size={18} title={false} />
                    <span>
                      {c.count} {c.status.toLowerCase()}
                    </span>
                  </li>
                ))}
              </ul>
            )
          })}
          {/* Fabrifind's pick: under the rows, above the buttons, across the whole table */}
          {pick && (
            <tr className={styles.pickRow}>
              <td colSpan={1 + materials.length + (addSlot ? 1 : 0)} className={styles.pickCell}>
                <div className={styles.pickHold}>
                  <PickStrip
                        pick={pick}
                        reduced={reduced}
                        garments={garments}
                        activeGarment={forGarment}
                        onGarment={onGarment}
                      />
                </div>
              </td>
            </tr>
          )}
          <tr className={styles.actionsRow}>
            <th scope="row" className={styles.rowHead}>
              [next steps]
            </th>
            {materials.map((m) => {
              const seller = sampleSeller(m)
              const added = seller ? inBag(m.id, seller.seller) : false
              const saved = savedIds.includes(m.id)
              return (
                <Cell key={m.id} m={m} out={m.id === leaving} reduced={reduced}>
                  <div className={styles.actions}>
                    <Link className={`${styles.pill} ${styles.filled}`} to={`/try-on?material=${m.id}`}>
                      try it on
                    </Link>
                    <button type="button" className={styles.pill} aria-pressed={saved} onClick={(e) => onSave(m, e.currentTarget)}>
                      {saved ? '✓ saved' : '+ save to my projects'}
                    </button>
                    {action === 'sample'
                      ? seller && (
                          <button
                            type="button"
                            className={styles.pill}
                            aria-pressed={added}
                            title={`from ${seller.seller}`}
                            aria-label={
                              added
                                ? `${m.name} sample from ${seller.seller} is in your sample bag`
                                : `Add a ${m.name} sample from ${seller.seller}`
                            }
                            onClick={() =>
                              addToBag({ materialId: m.id, seller: seller.seller, product: seller.product })
                            }
                          >
                            {added ? '✓ in sample bag' : 'add sample'}
                          </button>
                        )
                      : (
                          <Link
                            className={styles.pill}
                            to={`/chat?material=${encodeURIComponent(m.id)}${
                              m.sourcing[0] ? `&seller=${encodeURIComponent(m.sourcing[0].seller)}` : ''
                            }`}
                          >
                            ask for a quote
                          </Link>
                        )}
                    <Link className={styles.where} to={`/material/${m.id}/sellers`}>
                      where to buy <span aria-hidden="true">→</span>
                    </Link>
                  </div>
                </Cell>
              )
            })}
            {addSlot && <AddCell last />}
          </tr>
        </tbody>
      </table>
    </div>
  )
}
