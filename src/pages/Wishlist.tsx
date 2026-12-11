import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'framer-motion'
import { byId, families, priceText, type Material } from '../data/materials'
import { alertOf, useSaved, type WishAlert, type WishEntry } from '../saved/SavedContext'
import { COMPARE_MAX } from '../compare/CompareContext'
import { useProjects } from '../projects/ProjectsContext'
import { chapterTitle, rememberSaved, type Chapter } from '../projects/store'
import { useMode } from '../mode/ModeContext'
import { MODES } from '../config/modes'
import { availability, availabilityTags } from '../material/availability'
import { currentPrice } from '../data/demoWishlist'
import { FamilyTabs } from '../components/FamilyTabs/FamilyTabs'
import { SwatchCard } from '../components/SwatchCard/SwatchCard'
import styles from './Wishlist.module.css'

const ALL = 'All'
type Sort = 'newest' | 'low' | 'high'
const SORTS: { value: Sort; label: string }[] = [
  { value: 'newest', label: 'Newest first' },
  { value: 'low', label: 'Price: low to high' },
  { value: 'high', label: 'Price: high to low' },
]

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`

function savedAgo(iso: string) {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000)
  if (days <= 0) return 'Saved today'
  if (days === 1) return 'Saved yesterday'
  if (days < 21) return `Saved ${days} days ago`
  if (days < 60) return `Saved ${Math.round(days / 7)} weeks ago`
  return `Saved on ${new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`
}

const alertText = (a: WishAlert) => (a.kind === 'price' ? `Price dropped · ${inr(a.less)} less` : 'Back in stock')
const alertLine = (a: WishAlert) => (a.kind === 'price' ? `price dropped by ${inr(a.less)} a metre` : 'back in stock')

/** The seller a sample is ordered from: the cheapest listing with a price, else the first. */
function sampleSeller(m: Material) {
  return [...m.sourcing].sort((a, b) => (a.priceINRPerMetre ?? Infinity) - (b.priceINRPerMetre ?? Infinity))[0]
}

/** One line on what you can buy: student, price and small cuts; brand, bulk and minimum order. */
function availabilityLine(m: Material, bulk: boolean) {
  if (bulk) {
    const tags = availabilityTags(m)
    return tags.length ? tags.join(' · ') : 'bulk supply not listed'
  }
  const a = availability(m)
  const price = priceText(m)
  const cuts =
    a.smallCut != null
      ? `small cuts from ${a.smallCut.toLocaleString('en-IN')} m`
      : a.specialOrder
        ? 'no small cuts (special order)'
        : 'no small cuts listed'
  return `${price} · ${cuts}`
}

/** /wishlist: materials you like but haven't chosen yet (My projects holds the chosen ones). */
export function WishlistPage() {
  const { wishes, clearWishlist } = useSaved()
  const navigate = useNavigate()
  const reduced = useReducedMotion()
  const [family, setFamily] = useState(ALL)
  const [sort, setSort] = useState<Sort>('newest')
  const [picked, setPicked] = useState<string[]>([])

  const alerts = wishes.flatMap((e) => {
    const a = alertOf(e)
    const m = byId(e.materialId)
    return a && m ? [{ entry: e, alert: a, material: m }] : []
  })

  const shown = useMemo(() => {
    const price = (e: WishEntry) => currentPrice(e.materialId)
    const list = wishes.filter((e) => family === ALL || byId(e.materialId)?.family === family)
    return [...list].sort((a, b) => {
      if (sort === 'newest') return b.savedAt.localeCompare(a.savedAt)
      const pa = price(a)
      const pb = price(b)
      // materials with no published price go last either way
      if (pa == null || pb == null) return pa == null ? (pb == null ? 0 : 1) : -1
      return sort === 'low' ? pa - pb : pb - pa
    })
  }, [wishes, family, sort])

  // a removed material can't stay picked for comparing
  const pickedNow = picked.filter((id) => wishes.some((e) => e.materialId === id))
  const canCompare = pickedNow.length >= 2 && pickedNow.length <= COMPARE_MAX
  const togglePick = (id: string) =>
    setPicked((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : cur.length >= COMPARE_MAX ? cur : [...cur, id]))

  const jumpTo = (id: string) => {
    const go = () => {
      const el = document.getElementById(`wish-${id}`)
      if (!el) return
      el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' })
      el.focus({ preventScroll: true })
    }
    if (family !== ALL && byId(id)?.family !== family) {
      setFamily(ALL)
      window.setTimeout(go, 60)
    } else go()
  }

  return (
    <div className={styles.page}>
      <header className={styles.top}>
        <p className={styles.label}>Your wishlist</p>
        <h1 className={styles.title}>
          Saved for <em className={styles.serif}>later.</em>
        </h1>
        <p className={styles.meta}>
          {plural(wishes.length, 'material')} · {plural(alerts.length, 'update')}
        </p>

        {alerts.length > 0 && (
          <section className={styles.updates} aria-labelledby="wish-updates">
            <h2 id="wish-updates" className={styles.updatesTitle}>
              {plural(alerts.length, 'update')} since your last visit
            </h2>
            <ul className={styles.updateList}>
              {alerts.map(({ entry, alert, material }) => (
                <li key={entry.materialId}>
                  <button type="button" className={styles.update} onClick={() => jumpTo(entry.materialId)}>
                    <span className={styles.updateDot} aria-hidden="true" />
                    <span className={styles.updateText}>
                      <strong>{material.name}</strong> {alertLine(alert)}
                    </span>
                    <span aria-hidden="true">↓</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </header>

      {wishes.length === 0 ? (
        <EmptyState />
      ) : (
        <>
          <div className={styles.toolbar}>
            <div className={styles.filter}>
              <FamilyTabs options={[ALL, ...families]} active={family} onChange={setFamily} controls="wish-board" />
            </div>
            <div className={styles.tools}>
              <label className={styles.sort}>
                <span className={styles.sortLabel}>Sort</span>
                <select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
                  {SORTS.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                className={styles.compareBtn}
                disabled={!canCompare}
                onClick={() => navigate(`/compare?ids=${pickedNow.join(',')}`)}
              >
                Compare selected ({pickedNow.length}/{COMPARE_MAX})
              </button>
            </div>
          </div>

          <div id="wish-board" role="tabpanel" aria-label={family === ALL ? 'All saved materials' : family}>
            {shown.length === 0 ? (
              <div className={styles.noneHere}>
                <p>No saved materials in this family</p>
                <button type="button" className={styles.textBtn} onClick={() => setFamily(ALL)}>
                  Show all
                </button>
              </div>
            ) : (
              <LayoutGroup>
                <ul className={styles.grid} aria-label="Saved materials">
                  <AnimatePresence initial={false} mode="popLayout">
                    {shown.map((e) => {
                      const m = byId(e.materialId)
                      if (!m) return null
                      return (
                        <motion.li
                          key={e.materialId}
                          id={`wish-${e.materialId}`}
                          tabIndex={-1}
                          className={styles.slot}
                          layout={reduced ? false : 'position'}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          transition={{
                            layout: { type: 'spring', stiffness: 260, damping: 32, mass: 0.9 },
                            opacity: { duration: reduced ? 0.15 : 0.3 },
                          }}
                        >
                          <WishCard
                            entry={e}
                            material={m}
                            picked={pickedNow.includes(m.id)}
                            pickFull={pickedNow.length >= COMPARE_MAX}
                            onPick={() => togglePick(m.id)}
                          />
                        </motion.li>
                      )
                    })}
                  </AnimatePresence>
                </ul>
              </LayoutGroup>
            )}
          </div>

          <p className={styles.clear}>
            <button type="button" className={styles.textBtn} onClick={clearWishlist}>
              Clear example data
            </button>
          </p>
        </>
      )}
    </div>
  )
}

function EmptyState() {
  return (
    <div className={styles.empty}>
      <div className={styles.outlines} aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <h2 className={styles.emptyTitle}>Nothing saved yet</h2>
      <p className={styles.emptyText}>Tap the heart on any fabric to save it here.</p>
      <Link to="/library" className={styles.solid}>
        Browse the library
      </Link>
    </div>
  )
}

type CardProps = {
  entry: WishEntry
  material: Material
  picked: boolean
  pickFull: boolean
  onPick: () => void
}

/** A saved material: the swatch card, then when it was saved, a note, what you can buy and the actions. */
function WishCard({ entry, material: m, picked, pickFull, onPick }: CardProps) {
  const { updateWish, bag, addToBag } = useSaved()
  const { toast } = useProjects()
  const navigate = useNavigate()
  const { mode } = useMode()
  const bulk = MODES[mode].availability === 'bulk'
  const alert = alertOf(entry)
  const inBag = bag.some((b) => b.materialId === m.id)
  const seller = sampleSeller(m)

  const tag = alert && (
    <span className={styles.tag}>
      <span className={styles.tagHole} aria-hidden="true" />
      <span>{alertText(alert)}</span>
      <button
        type="button"
        className={styles.gotIt}
        aria-label={`Got it, hide the ${alert.kind === 'price' ? 'price drop' : 'back in stock'} note on ${m.name}`}
        onClick={() => updateWish(m.id, { alertSeen: true })}
      >
        Got it
      </button>
    </span>
  )

  const orderSample = () => {
    if (!seller) return
    addToBag({ materialId: m.id, seller: seller.seller, product: seller.product })
    toast({ text: 'Added to sample bag ·', action: { label: 'View', onClick: () => navigate('/sample-bag') }, ms: 4200 })
  }

  return (
    <div className={styles.wish}>
      <SwatchCard
        material={m}
        label={m.family}
        as="h2"
        cornerTag={tag || undefined}
        oldPrice={alert?.kind === 'price' ? alert.was : undefined}
      />
      <div className={styles.extra}>
        <p className={styles.ago}>{savedAgo(entry.savedAt)}</p>
        <Note entry={entry} name={m.name} />
        <p className={styles.avail}>
          <span className="visually-hidden">{bulk ? 'Bulk availability: ' : 'Price and small cuts: '}</span>
          {availabilityLine(m, bulk)}
        </p>
        <div className={styles.actions}>
          {inBag ? (
            <button type="button" className={styles.action} disabled>
              In sample bag ✓
            </button>
          ) : (
            <button
              type="button"
              className={`${styles.action} ${styles.actionMain}`}
              disabled={!seller}
              onClick={orderSample}
            >
              Order a sample
            </button>
          )}
          <MovePicker material={m} />
        </div>
        <label className={styles.pick}>
          <input type="checkbox" checked={picked} disabled={!picked && pickFull} onChange={onPick} />
          <span>Compare</span>
          <span className="visually-hidden"> {m.name}</span>
        </label>
      </div>
    </div>
  )
}

/** "Why I saved this…": edited in place, saved as you type. */
function Note({ entry, name }: { entry: WishEntry; name: string }) {
  const { updateWish } = useSaved()
  const [savedHint, setSavedHint] = useState(false)
  const timer = useRef<number>()
  useEffect(() => () => clearTimeout(timer.current), [])
  const id = `note-${entry.materialId}`
  return (
    <div className={styles.noteWrap}>
      <label htmlFor={id} className="visually-hidden">
        Why I saved {name}
      </label>
      <textarea
        id={id}
        className={styles.note}
        rows={2}
        placeholder="Why I saved this…"
        value={entry.note}
        maxLength={240}
        onChange={(e) => {
          updateWish(entry.materialId, { note: e.target.value })
          setSavedHint(false)
          clearTimeout(timer.current)
          timer.current = window.setTimeout(() => setSavedHint(true), 700)
        }}
        onBlur={() => clearTimeout(timer.current)}
      />
      <span className={styles.noteSaved} role="status" aria-live="polite">
        {savedHint ? 'Note saved' : ''}
      </span>
    </div>
  )
}

type Step = { at: 'closed' } | { at: 'list' } | { at: 'new' } | { at: 'keep'; chapter: Chapter; already: boolean }

/** "Move to project": pick one of your projects (or start one), then keep it here too, or not. */
function MovePicker({ material: m }: { material: Material }) {
  const { chapters, addItem, createChapter, openChapter, toast } = useProjects()
  const { removeWish } = useSaved()
  const navigate = useNavigate()
  const [step, setStep] = useState<Step>({ at: 'closed' })
  const [name, setName] = useState('')
  const box = useRef<HTMLDivElement>(null)
  const btn = useRef<HTMLButtonElement>(null)
  const open = step.at !== 'closed'
  const panelId = `move-${m.id}`

  const close = (focus = true) => {
    setStep({ at: 'closed' })
    setName('')
    if (focus) btn.current?.focus()
  }

  // Escape or a click outside closes it
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) close(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  // focus the first thing in each step
  useEffect(() => {
    if (open) box.current?.querySelector<HTMLElement>('[data-first]')?.focus()
  }, [step.at, open])

  const addTo = (ch: Chapter) => {
    const already = ch.items.some((i) => i.type === 'material' && i.materialId === m.id)
    if (!already && !addItem(ch.id, { type: 'material', materialId: m.id })) return close()
    rememberSaved(ch.id)
    setStep({ at: 'keep', chapter: ch, already })
  }

  const finish = (keep: boolean, ch: Chapter) => {
    const openIt = { label: 'Open', onClick: () => (openChapter(ch.id), navigate('/projects')) }
    if (!keep) removeWish(m.id)
    toast({ text: `${keep ? 'Added to' : 'Moved to'} ${chapterTitle(ch)} ·`, action: openIt, ms: 4200 })
    close(keep)
  }

  return (
    <div ref={box} className={styles.move}>
      <button
        ref={btn}
        type="button"
        className={styles.action}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => (open ? close() : setStep({ at: 'list' }))}
      >
        Move to project
      </button>
      {open && (
        <div id={panelId} className={styles.picker} role="group" aria-label={`Move ${m.name} to a project`}>
          {step.at === 'list' && (
            <>
              <p className={styles.pickerTitle}>Move to which project?</p>
              <ul className={styles.pickerList}>
                {chapters.map((c, i) => (
                  <li key={c.id}>
                    <button type="button" className={styles.pickerItem} data-first={i === 0 || undefined} onClick={() => addTo(c)}>
                      {chapterTitle(c)}
                    </button>
                  </li>
                ))}
                <li>
                  <button
                    type="button"
                    className={`${styles.pickerItem} ${styles.pickerNew}`}
                    data-first={chapters.length === 0 || undefined}
                    onClick={() => setStep({ at: 'new' })}
                  >
                    New project…
                  </button>
                </li>
              </ul>
            </>
          )}
          {step.at === 'new' && (
            <form
              className={styles.pickerForm}
              onSubmit={(e) => {
                e.preventDefault()
                const n = name.trim()
                if (!n) return
                const ch = createChapter(n, 'rose')
                if (ch) addTo(ch)
              }}
            >
              <label htmlFor={`${panelId}-name`} className={styles.pickerTitle}>
                Name the new project
              </label>
              <input
                id={`${panelId}-name`}
                data-first
                className={styles.pickerInput}
                value={name}
                maxLength={60}
                placeholder="e.g. Summer jury dress"
                onChange={(e) => setName(e.target.value)}
              />
              <div className={styles.pickerRow}>
                <button type="button" className={styles.textBtn} onClick={() => setStep({ at: 'list' })}>
                  Back
                </button>
                <button type="submit" className={styles.smallSolid} disabled={!name.trim()}>
                  Create and add
                </button>
              </div>
            </form>
          )}
          {step.at === 'keep' && (
            <>
              <p className={styles.pickerTitle}>
                {step.already ? 'Already in' : 'Added to'} {chapterTitle(step.chapter)}.
              </p>
              <p className={styles.pickerAsk}>Keep it in your wishlist too?</p>
              <div className={styles.pickerRow}>
                <button type="button" className={styles.smallSolid} data-first onClick={() => finish(true, step.chapter)}>
                  Yes
                </button>
                <button type="button" className={styles.smallLine} onClick={() => finish(false, step.chapter)}>
                  No
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}
