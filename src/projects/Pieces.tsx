import { useEffect, useRef, useState } from 'react'
import { byId, evidenceCounts, type Material } from '../data/materials'
import { FabricSwatch } from '../components/FabricSwatch/FabricSwatch'
import { EvidenceStamp } from '../components/EvidenceStamp/EvidenceStamp'
import { PearlPin } from '../components/PearlPin/PearlPin'
import { LookFigure } from '../tryon/LookFigure'
import { garmentById } from '../tryon/garments'
import { dyeName } from '../tryon/looks'
import type { Tracked } from '../saved/SavedContext'
import { STEPS, dayWord, trackAt, useNow } from '../saved/tracking'
import { isLargeMaterial } from './layout'
import type { Chapter, Item, LookItem, MaterialItem, NoteItem, SketchItem } from './store'
import styles from './Collage.module.css'

/* ─────────────────────────── words ─────────────────────────── */

/** "tencel lyocell", "khadi", "cupro": a material as it reads in a caption. */
export function shortName(m: Material | undefined) {
  if (!m) return 'toile'
  const n = m.name.replace(/\s*\(.*?\)/g, '').trim()
  return (n.includes('/') ? n.split('/').pop()!.trim() : n).toLowerCase()
}

const priceShort = (m: Material) => {
  const p = m.lenses.practical.priceINRPerMetre
  if (p?.min == null) return null
  return p.max != null && p.max !== p.min ? `₹${p.min}–${p.max} / m` : `₹${p.min} / m`
}

const drapeWord = (m: Material) => m.lenses.basic.drape?.split(/[,;(]/)[0].trim().toLowerCase() || null

export const lookCaption = (l: LookItem['look']) => {
  const g = garmentById(l.garment)?.name.toLowerCase() ?? 'look'
  const dye = l.dye ? ` · ${dyeName(l.dye)}` : ''
  return `${g} in ${shortName(l.fabric ? byId(l.fabric) : undefined)}${dye}`
}

export const noteLabel = (kind: NoteItem['kind'], brand: boolean) =>
  kind === 'note' ? 'note' : brand ? 'supplier note' : 'faculty note'

/** What a screen reader hears for each piece. */
export function ariaLabel(item: Item, brand: boolean, n: number) {
  switch (item.type) {
    case 'material': {
      const m = byId(item.materialId)
      return `${m?.name ?? 'Material'}${item.usedFor ? ` for the ${item.usedFor}` : ''}, material`
    }
    case 'look':
      return `Look ${n}: ${lookCaption(item.look)}, look`
    case 'sketch':
      return `Sketch ${n}${item.fabric ? ` in ${shortName(byId(item.fabric))}` : ''}, sketch`
    case 'note':
      return `${noteLabel(item.kind, brand)}: ${item.text || 'empty'}`
  }
}

/* ─────────────────────────── samples ─────────────────────────── */

export type SampleRow = { key: string; materialId: string; name: string; qty: number; seller: string; sentAt: string; track: string[] }

/** The sent requests whose material is in this chapter: one row per material sent. */
export function sampleRows(ch: Chapter, sent: Tracked[]): SampleRow[] {
  const ids = new Set(ch.items.flatMap((i) => (i.type === 'material' ? [i.materialId] : [])))
  return sent.flatMap((r) =>
    r.items
      .filter((x) => ids.has(x.materialId))
      .map((x) => ({
        key: `${r.id}-${x.materialId}-${x.seller}-${x.product}`,
        materialId: x.materialId,
        name: byId(x.materialId)?.name.replace(/\s*\(.*?\)/g, '') ?? x.materialId,
        qty: x.qty,
        seller: x.seller,
        sentAt: r.sentAt,
        track: r.track,
      })),
  )
}

/** "Out for delivery from Suvetah · expected today (estimated)" */
function stateLine(r: SampleRow, now: number) {
  const t = trackAt(r.track, now)
  return `${t.step.label} from ${r.seller}${t.delivered ? '' : ` · expected ${dayWord(t.expected, now)} (estimated)`}`
}

const dayMonth = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })

export function SamplesCard({ rows }: { rows: SampleRow[] }) {
  const now = useNow(5000)
  return (
    <div className={`${styles.card} ${styles.samples}`}>
      <p className={styles.samplesTitle}>Samples</p>
      <ul className={styles.sampleList}>
        {rows.map((r) => (
          <li key={r.key} className={styles.sampleRow}>
            <span className={styles.postmark} aria-hidden="true">
              <span>{dayMonth(r.sentAt)}</span>
            </span>
            <span className={styles.sampleText}>
              <span className={styles.sampleName}>
                {r.name} · {r.qty} m
              </span>
              <span className={styles.sampleState}>{stateLine(r, now)}</span>
            </span>
            {/* the same six steps as the sample bag */}
            <span className={styles.marks} role="img" aria-label={`${trackAt(r.track, now).step.label}, step ${trackAt(r.track, now).index + 1} of ${STEPS.length}`}>
              {STEPS.map((s, i) => (
                <span key={s.id} data-done={i <= trackAt(r.track, now).index || undefined} />
              ))}
            </span>
          </li>
        ))}
      </ul>
      <p className={styles.legend}>requested · confirmed · packed · on the way · out · delivered</p>
    </div>
  )
}

/* ─────────────────────────── pieces ─────────────────────────── */

export function MaterialPiece({ item, index }: { item: MaterialItem; index: number }) {
  const m = byId(item.materialId)
  if (!m) return <p className={styles.label}>a material that’s no longer listed</p>
  const big = isLargeMaterial(index)
  const price = priceShort(m)
  const drape = drapeWord(m)
  return (
    <div className={styles.material} data-big={big || undefined}>
      <p className={styles.label}>
        {m.name.replace(/\s*\(.*?\)/g, '')}
        {item.usedFor ? ` · ${item.usedFor}` : ''}
      </p>
      <FabricSwatch id={m.id} pinked={false} className={styles.swatch} />
      <p className={styles.meta}>
        <span>{price ?? 'price not published'}</span>
        {drape && <span className={styles.drape}>{drape}</span>}
      </p>
      {m.evidence.length > 0 && (
        <span className={styles.stamps}>
          {evidenceCounts(m).map((c) => (
            <EvidenceStamp key={c.status} status={c.status} size={17} />
          ))}
        </span>
      )}
    </div>
  )
}

/** chest to mid-thigh of the arch photo: what fits a polaroid */
const POLAROID_CROP = { x: 250, y: 300, w: 524, h: 680 }

export function LookPiece({ item, n }: { item: LookItem; n: number }) {
  return (
    <div className={styles.look}>
      <p className={styles.label}>look {String(n).padStart(2, '0')}</p>
      <div className={styles.polaroid}>
        <div className={styles.photo}>
          <LookFigure look={item.look} crop={POLAROID_CROP} className={styles.figure} />
        </div>
        <p className={styles.caption}>{lookCaption(item.look)}</p>
      </div>
    </div>
  )
}

export function SketchPiece({ item, n }: { item: SketchItem; n: number }) {
  return (
    <div className={`${styles.card} ${styles.sketch}`}>
      <p className={styles.label}>sketch {String(n).padStart(2, '0')}</p>
      <img className={styles.sketchImg} src={item.image} alt="" draggable={false} />
      <p className={styles.caption}>{item.fabric ? `in ${shortName(byId(item.fabric))}` : 'a sketch'}</p>
    </div>
  )
}

type NoteProps = {
  item: NoteItem
  brand: boolean
  editing: boolean
  onDone: (text: string) => void
}

/** A lined note, or a pink sticky for a faculty / supplier note. Typed into in place. */
export function NotePiece({ item, brand, editing, onDone }: NoteProps) {
  const [draft, setDraft] = useState(item.text)
  const area = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    if (!editing) return
    setDraft(item.text)
    const t = area.current
    if (t) {
      t.focus({ preventScroll: true })
      t.setSelectionRange(t.value.length, t.value.length)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing])

  const sticky = item.kind !== 'note'
  return (
    <div className={sticky ? styles.sticky : styles.lined}>
      {sticky && <p className={styles.stickyLabel}>{noteLabel(item.kind, brand)}</p>}
      {editing ? (
        <textarea
          ref={area}
          className={styles.noteInput}
          aria-label={noteLabel(item.kind, brand)}
          value={draft}
          placeholder="write here…"
          rows={Math.max(2, draft.split('\n').length + Math.floor(draft.length / (sticky ? 16 : 25)))}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => onDone(draft)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault()
              e.stopPropagation()
              onDone(draft)
            }
          }}
          onPointerDown={(e) => e.stopPropagation()}
        />
      ) : (
        <p className={styles.noteText}>{item.text || <span className={styles.placeholder}>write here…</span>}</p>
      )}
    </div>
  )
}

/* ─────────────────────────── decorations ─────────────────────────── */

export function WaxSeal() {
  return (
    <svg className={styles.seal} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <radialGradient id="mf-seal" cx="0.38" cy="0.32" r="0.8">
          <stop offset="0" stopColor="var(--stamp-light)" />
          <stop offset="0.55" stopColor="var(--stamp-mid)" />
          <stop offset="1" stopColor="var(--stamp-dark)" />
        </radialGradient>
      </defs>
      <path
        d="M32 2c5 0 7 3 11 4s8 1 10 5 0 7 2 11 5 6 5 10-3 7-4 11 0 8-4 10-7 0-11 2-6 5-10 5-7-3-11-4-8-1-10-5 0-7-2-11-5-6-5-10 3-7 4-11 0-8 4-10 7 0 11-2 6-5 10-5z"
        fill="url(#mf-seal)"
      />
      <circle cx="32" cy="32" r="19" fill="none" stroke="rgba(var(--paper-rgb), 0.35)" strokeWidth="1.2" />
      <text x="32" y="41" textAnchor="middle" fontFamily="var(--font-ui)" fontWeight="500" fontSize="26" fill="rgba(var(--paper-rgb), 0.92)">
        E
      </text>
    </svg>
  )
}

export function Pearl() {
  return <PearlPin size={18} needle={0} className={styles.pearl} />
}
