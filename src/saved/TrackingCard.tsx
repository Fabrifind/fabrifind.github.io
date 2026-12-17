import { useId, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { byId } from '../data/materials'
import { sellerName } from '../material/profile'
import { FabricSwatch } from '../components/FabricSwatch/FabricSwatch'
import { useProjects } from '../projects/ProjectsContext'
import { chapterTitle } from '../projects/store'
import { useSaved, type Tracked } from './SavedContext'
import { LAST, PROTOTYPE_NOTE, STEPS, dayWord, demoControls, expectedText, trackAt, useNow, whenText, type TrackNow } from './tracking'
import styles from './TrackingCard.module.css'

/** One seller's part of a sent request: what the tracking card shows. */
export type TrackGroup = { key: string; req: Tracked; seller: string; items: Tracked['items'] }

/** Every request split by seller, newest first; only `seller`'s when given. */
export function useTrackGroups(seller?: string) {
  const { sent } = useSaved()
  return useMemo(
    () =>
      [...sent]
        .sort((a, b) => b.sentAt.localeCompare(a.sentAt))
        .flatMap((req) => {
          const sellers = [...new Set(req.items.map((x) => x.seller))].filter((s) => !seller || s === seller)
          return sellers.map((s): TrackGroup => ({ key: `${req.id}|${s}`, req, seller: s, items: req.items.filter((x) => x.seller === s) }))
        }),
    [sent, seller],
  )
}

const short = (id: string) => byId(id)?.name.replace(/\s*\(.*?\)/g, '') ?? id

/** The six steps as a line of dots, filled up to the current one. */
export function StepLine({ t, label }: { t: TrackNow; label?: string }) {
  return (
    <div className={styles.line} role="img" aria-label={label ?? `Step ${t.index + 1} of ${STEPS.length}: ${t.step.label}`}>
      <span className={styles.lineFill} style={{ width: `${t.progress * 100}%` }} />
      {STEPS.map((s, i) => (
        <span key={s.id} className={styles.dot} data-done={i <= t.index || undefined} data-now={i === t.index || undefined} />
      ))}
    </div>
  )
}

/** The current step in one short line: "Out for delivery · Expected today (estimated)". */
export function StepText({ t, now }: { t: TrackNow; now: number }) {
  return (
    <p className={styles.stepText}>
      {t.delivered ? (
        <>
          <strong>Delivered</strong> {dayWord(t.expected, now)}
        </>
      ) : (
        <>
          <strong>{t.step.label}</strong>
          <span aria-hidden="true"> · </span>
          {expectedText(t, now)}
        </>
      )}
    </p>
  )
}

/** A swatch note saved into the project that holds this fabric (or the open one). */
function SwatchNote({ materialId, seller }: { materialId: string; seller: string }) {
  const { chapters, active, addItem, toast, openSave, openChapter } = useProjects()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const id = useId()
  const save = (btn: HTMLElement) => {
    const ch = chapters.find((c) => c.items.some((i) => i.type === 'material' && i.materialId === materialId)) ?? active ?? chapters[0]
    if (!ch) return openSave({ kind: 'new-chapter' }, btn)
    const item = addItem(ch.id, { type: 'note', kind: 'note', text: `Swatch note · ${short(materialId)} from ${sellerName(seller)}\n${text.trim()}` })
    if (!item) return
    setOpen(false)
    setText('')
    toast({
      text: `Swatch note saved to ${chapterTitle(ch)}`,
      action: {
        label: 'open →',
        onClick: () => {
          openChapter(ch.id)
          navigate('/projects')
        },
      },
    })
  }
  if (!open)
    return (
      <button type="button" className={styles.action} onClick={() => setOpen(true)}>
        Add a swatch note
      </button>
    )
  return (
    <div className={styles.note}>
      <label htmlFor={id} className="visually-hidden">
        Swatch note for {short(materialId)}
      </label>
      <textarea
        id={id}
        className={styles.noteBox}
        value={text}
        rows={2}
        autoFocus
        placeholder="How does it feel, drape and wash?"
        onChange={(e) => setText(e.target.value)}
      />
      <div className={styles.noteBtns}>
        <button type="button" className={styles.action} disabled={!text.trim()} onClick={(e) => save(e.currentTarget)}>
          Save note
        </button>
        <button type="button" className={styles.quiet} onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
    </div>
  )
}

/** Every step with its time; future ones marked "estimated". */
export function Timeline({ times, t, id }: { times: string[]; t: TrackNow; id?: string }) {
  return (
    <ol id={id} className={styles.timeline}>
      {STEPS.map((s, i) => {
        const done = i <= t.index
        return (
          <li key={s.id} data-done={done || undefined} data-now={i === t.index || undefined}>
            <span className={styles.tlDot} aria-hidden="true" />
            <span className={styles.tlLabel}>{s.label}</span>
            <span className={styles.tlWhen}>
              {whenText(times[i])}
              {!done && <em> · estimated</em>}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

/** After delivery: ask for a quote, try it on, add a swatch note. */
export function AfterDelivery({ materialId, seller }: { materialId: string; seller: string }) {
  return (
    <div className={styles.after}>
      <Link to={`/chat?material=${materialId}&seller=${encodeURIComponent(seller)}`} className={styles.action}>
        Ask for a quote
      </Link>
      <Link to={`/try-on?material=${materialId}`} className={styles.action}>
        Try it on a garment
      </Link>
      <SwatchNote materialId={materialId} seller={seller} />
    </div>
  )
}

/** "Next step (demo)", only with ?demo=1. */
export function DemoNext({ reqId, t }: { reqId: string; t: TrackNow }) {
  const { advanceSample } = useSaved()
  if (!demoControls() || t.index >= LAST) return null
  return (
    <button type="button" className={styles.demo} onClick={() => advanceSample(reqId)}>
      Next step (demo)
    </button>
  )
}

export const PrototypeNote = () => <p className={styles.proto}>{PROTOTYPE_NOTE}</p>

/**
 * One seller's samples from one request: swatch, current step, expected day and a
 * progress line, with the full timeline a click away. Future dates are marked
 * "estimated". Once delivered: ask for a quote, try it on, add a swatch note.
 */
export function TrackingCard({ g, chatLink = true }: { g: TrackGroup; chatLink?: boolean }) {
  const now = useNow(1000)
  const [open, setOpen] = useState(false)
  const listId = useId()
  const t = trackAt(g.req.track, now)
  const first = g.items[0]
  const names = g.items.map((x) => short(x.materialId)).join(', ')
  return (
    <article className={styles.card} aria-label={`${names} sample from ${sellerName(g.seller)}: ${t.step.label}`}>
      <div className={styles.top}>
        <span className={styles.swatch} aria-hidden="true">
          <FabricSwatch id={first.materialId} pinked={false} />
        </span>
        <div className={styles.text}>
          <p className={styles.title}>
            {names} <span className={styles.from}>· {g.items.length === 1 ? `${first.qty} m sample` : `${g.items.length} samples`} from {sellerName(g.seller)}</span>
          </p>
          <StepText t={t} now={now} />
          <StepLine t={t} />
        </div>
      </div>

      <div className={styles.row}>
        <button type="button" className={styles.toggle} aria-expanded={open} aria-controls={listId} onClick={() => setOpen((v) => !v)}>
          <span className={styles.caret} aria-hidden="true">
            ▾
          </span>
          {open ? 'Hide timeline' : 'Full timeline'}
        </button>
        {chatLink && (
          <Link to={`/chat?seller=${encodeURIComponent(g.seller)}`} className={styles.action}>
            Message seller
          </Link>
        )}
        <DemoNext reqId={g.req.id} t={t} />
      </div>

      {open && <Timeline id={listId} times={g.req.track} t={t} />}
      {t.delivered && <AfterDelivery materialId={first.materialId} seller={g.seller} />}
      <PrototypeNote />
    </article>
  )
}

/** Your samples from this seller, at the top of their chat. */
export function SellerTracking({ seller }: { seller: string }) {
  const groups = useTrackGroups(seller)
  if (!groups.length) return null
  return (
    <section className={styles.stack} aria-label="Your samples from this seller">
      {groups.slice(0, 2).map((g) => (
        <TrackingCard key={g.key} g={g} chatLink={false} />
      ))}
    </section>
  )
}

/** All your samples, newest first (Ask Fabrifind's "where is my sample?"). */
export function TrackingList({ max = 4 }: { max?: number }) {
  const groups = useTrackGroups()
  const [all, setAll] = useState(false)
  if (!groups.length) return null
  const shown = all ? groups : groups.slice(0, max)
  return (
    <section className={styles.stack} aria-label="Your samples">
      {shown.map((g) => (
        <TrackingCard key={g.key} g={g} />
      ))}
      {groups.length > max && (
        <button type="button" className={styles.toggle} onClick={() => setAll((v) => !v)} aria-expanded={all}>
          {all ? 'Show fewer' : `Show all ${groups.length}`}
        </button>
      )}
    </section>
  )
}
