import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent as RPointerEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { byId } from '../data/materials'
import { useProjects } from './ProjectsContext'
import { InlineEdit } from './Diary'
import {
  autoPositions,
  BASE_H,
  canvasHeight,
  DECOR,
  fromPos,
  PEARL,
  piecesOf,
  SAMPLES_ID,
  toPos,
  type Rect,
  type Size,
} from './layout'
import {
  ariaLabel,
  LookPiece,
  MaterialPiece,
  NotePiece,
  Pearl,
  SamplesCard,
  SketchPiece,
  WaxSeal,
  type SampleRow,
} from './Pieces'
import type { Chapter, Item, Pos } from './store'
import styles from './Collage.module.css'

export type Filter = 'all' | 'material' | 'look' | 'sketch' | 'samples' | 'note'

type Props = {
  chapter: Chapter
  rows: SampleRow[]
  filter: Filter
  brand: boolean
  phone: boolean
  reduced: boolean
  editing: string | null
  setEditing: (id: string | null) => void
  /** bumped by "tidy up" */
  tidyKey: number
}

const DRAG_START = 4

/* ─────────────────────────── mood words ─────────────────────────── */

/** The chosen materials' hand-feel words, most common first: three a side. */
export function moodWords(ch: Chapter) {
  if (ch.moodWords) return ch.moodWords
  const count = new Map<string, number>()
  ch.items.forEach((i) => {
    if (i.type !== 'material') return
    byId(i.materialId)?.lenses.basic.handFeel?.forEach((w) => {
      const k = w.trim().toLowerCase()
      if (k) count.set(k, (count.get(k) ?? 0) + 1)
    })
  })
  // most common first; a tie keeps the order they first appeared
  const words = [...count.entries()].sort((a, b) => b[1] - a[1]).map(([w]) => w).slice(0, 6)
  return { left: words.slice(0, 3), right: words.slice(3, 6) }
}

function WordsEditor({ chapter, onClose }: { chapter: Chapter; onClose: () => void }) {
  const { updateChapter } = useProjects()
  const cur = moodWords(chapter)
  const [left, setLeft] = useState(cur.left.join(', '))
  const [right, setRight] = useState(cur.right.join(', '))
  const box = useRef<HTMLFormElement>(null)
  const id = useId()
  useEffect(() => {
    box.current?.querySelector('input')?.focus()
    const down = (e: PointerEvent) => !box.current?.contains(e.target as Node) && onClose()
    window.addEventListener('pointerdown', down)
    return () => window.removeEventListener('pointerdown', down)
  }, [onClose])
  const split = (s: string) =>
    s
      .split(',')
      .map((w) => w.trim().toLowerCase())
      .filter(Boolean)
      .slice(0, 3)
  return (
    <form
      ref={box}
      className={styles.popover}
      aria-label="Edit mood words"
      onKeyDown={(e) => e.key === 'Escape' && (e.stopPropagation(), onClose())}
      onSubmit={(e) => {
        e.preventDefault()
        updateChapter(chapter.id, { moodWords: { left: split(left), right: split(right) } })
        onClose()
      }}
    >
      <label className={styles.popLabel} htmlFor={`${id}-l`}>
        left words
      </label>
      <input id={`${id}-l`} className={styles.popInput} value={left} onChange={(e) => setLeft(e.target.value)} placeholder="soft, smooth, cool" />
      <label className={styles.popLabel} htmlFor={`${id}-r`}>
        right words
      </label>
      <input id={`${id}-r`} className={styles.popInput} value={right} onChange={(e) => setRight(e.target.value)} placeholder="crisp, airy, natural" />
      <p className={styles.popHint}>up to three each, separated by commas</p>
      <div className={styles.popButtons}>
        {chapter.moodWords && (
          <button
            type="button"
            className={styles.textBtn}
            onClick={() => {
              updateChapter(chapter.id, { moodWords: undefined })
              onClose()
            }}
          >
            from my materials
          </button>
        )}
        <button type="submit" className={styles.smallSolid}>
          save
        </button>
      </div>
    </form>
  )
}

/* ─────────────────────────── one piece ─────────────────────────── */

type PieceProps = {
  id: string
  label: string
  /** in canvas-width units */
  at: { x: number; y: number }
  size: Size
  z: number
  maxY: number
  canvas: React.RefObject<HTMLDivElement>
  dim: boolean
  /** a clickable piece is a button; the rest are focusable groups that still move */
  clickable: boolean
  locked?: boolean
  hintId: string
  className?: string
  /** also brings it to the front */
  onMove: (x: number, y: number) => void
  onActivate?: () => void
  onRemove?: () => void
  children: ReactNode
}

function Piece({ id, label, at, size, z, maxY, canvas, dim, clickable, locked, hintId, className = '', onMove, onActivate, onRemove, children }: PieceProps) {
  const [live, setLive] = useState<{ x: number; y: number } | null>(null)
  const drag = useRef<{ sx: number; sy: number; px: number; py: number; moved: boolean; unit: number } | null>(null)
  const clampX = (x: number) => Math.min(100 - size.w, Math.max(0, x))
  const clampY = (y: number) => Math.min(maxY - size.h, Math.max(0, y))

  const down = (e: RPointerEvent<HTMLDivElement>) => {
    if (locked || e.button !== 0) return
    const w = canvas.current?.getBoundingClientRect().width ?? 1000
    drag.current = { sx: e.clientX, sy: e.clientY, px: at.x, py: at.y, moved: false, unit: w / 100 }
  }
  const move = (e: RPointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d) return
    const dx = e.clientX - d.sx
    const dy = e.clientY - d.sy
    if (!d.moved) {
      if (Math.hypot(dx, dy) < DRAG_START) return
      d.moved = true
      e.currentTarget.setPointerCapture(e.pointerId)
    }
    setLive({ x: clampX(d.px + dx / d.unit), y: clampY(d.py + dy / d.unit) })
  }
  const up = (e: RPointerEvent<HTMLDivElement>) => {
    const d = drag.current
    drag.current = null
    if (!d) return
    if (d.moved) {
      const x = clampX(d.px + (e.clientX - d.sx) / d.unit)
      const y = clampY(d.py + (e.clientY - d.sy) / d.unit)
      onMove(x, y)
      setLive(null)
    } else onActivate?.()
  }
  const cancel = () => {
    drag.current = null
    setLive(null)
  }

  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget || locked) return
    const step = e.shiftKey ? 4 : 1
    const arrows: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }
    const a = arrows[e.key]
    if (a) {
      e.preventDefault()
      onMove(clampX(at.x + a[0]), clampY(at.y + a[1]))
    } else if ((e.key === 'Enter' || e.key === ' ') && onActivate) {
      e.preventDefault()
      onActivate()
    } else if ((e.key === 'Delete' || e.key === 'Backspace') && onRemove) {
      e.preventDefault()
      onRemove()
    }
  }

  const p = live ?? at
  return (
    <div
      className={`${styles.piece} ${className}`}
      data-id={id}
      data-lifted={live ? '' : undefined}
      data-dim={dim || undefined}
      style={{
        left: `${p.x}%`,
        top: `calc(var(--u) * ${p.y})`,
        width: `calc(var(--u) * ${size.w})`,
        zIndex: live ? 999 : 10 + z,
      }}
    >
      <div
        className={styles.hit}
        role={clickable ? 'button' : 'group'}
        aria-roledescription={clickable ? undefined : 'movable piece'}
        tabIndex={locked ? -1 : 0}
        aria-label={label}
        aria-describedby={hintId}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={cancel}
        onKeyDown={key}
      >
        {children}
      </div>
      {onRemove && (
        <button type="button" className={styles.remove} aria-label={`Remove ${label}`} onClick={onRemove}>
          ×
        </button>
      )}
    </div>
  )
}

/* ─────────────────────────── the collage ─────────────────────────── */

const kindOf = (id: string, items: Item[]): Filter | 'decor' =>
  id === SAMPLES_ID ? 'samples' : id.startsWith('decor-') ? 'decor' : (items.find((i) => i.id === id)?.type ?? 'decor')

export function Collage({ chapter: ch, rows, filter, brand, phone, reduced, editing, setEditing, tidyKey }: Props) {
  const { setPositions, removeItem, updateItem, updateChapter } = useProjects()
  const navigate = useNavigate()
  const canvas = useRef<HTMLDivElement>(null)
  const hintId = useId()
  const [tidying, setTidying] = useState(false)
  const [wordsOpen, setWordsOpen] = useState(false)

  const pieces = useMemo(() => piecesOf(ch, rows.length), [ch, rows.length])
  const sizes = useMemo(() => {
    const m = new Map<string, Size>(pieces.map((p) => [p.id, p.size]))
    DECOR.pearls.forEach((id) => m.set(id, PEARL))
    return m
  }, [pieces])

  // new pieces get a tidy spot around the ones already placed, and keep it
  const auto = useMemo(() => autoPositions(pieces, ch.positions), [pieces, ch.positions])
  useEffect(() => {
    if (Object.keys(auto).length) setPositions(ch.id, auto)
  }, [auto, ch.id, setPositions])
  const positions: Record<string, Pos> = { ...auto, ...ch.positions }

  // "tidy up": everything back to the automatic layout
  const firstTidy = useRef(tidyKey)
  useEffect(() => {
    if (tidyKey === firstTidy.current) return
    firstTidy.current = tidyKey
    setPositions(ch.id, autoPositions(pieces, {}, true))
    if (reduced) return
    setTidying(true)
    const t = window.setTimeout(() => setTidying(false), 700)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tidyKey])

  const rects: Rect[] = [...sizes.entries()].flatMap(([id, s]) => (positions[id] ? [{ ...s, ...fromPos(positions[id]) }] : []))
  const H = canvasHeight(rects)
  const topZ = Math.max(0, ...Object.values(ch.positions).map((p) => p.z ?? 0))

  const counters: Record<string, number> = {}
  const numbered = ch.items.map((i) => ({ item: i, n: (counters[i.type] = (counters[i.type] ?? 0) + 1) }))
  const words = moodWords(ch)
  const first = ch.name.split(/\s+/)[0]?.toUpperCase()
  const hasMaterials = ch.items.some((i) => i.type === 'material')

  const open = (item: Item) => {
    if (item.type === 'material') navigate(`/material/${item.materialId}`)
    if (item.type === 'look') {
      const q = new URLSearchParams({ garment: item.look.garment, model: item.look.model })
      if (item.look.fabric) q.set('material', item.look.fabric)
      if (item.look.dye) q.set('dye', item.look.dye)
      navigate(`/try-on?${q}`)
    }
    if (item.type === 'note') setEditing(item.id)
  }
  const finishNote = (id: string, text: string) => {
    setEditing(null)
    if (!text.trim()) removeItem(ch.id, id, { quiet: true })
    else updateItem(ch.id, id, { text: text.trim() })
    window.setTimeout(() => document.querySelector<HTMLElement>(`[data-id="${id}"] [tabindex="0"]`)?.focus({ preventScroll: true }), 0)
  }

  const body = (item: Item, n: number, index: number) => {
    switch (item.type) {
      case 'material':
        return <MaterialPiece item={item} index={index} />
      case 'look':
        return <LookPiece item={item} n={n} />
      case 'sketch':
        return <SketchPiece item={item} n={n} />
      case 'note':
        return <NotePiece item={item} brand={brand} editing={editing === item.id} onDone={(t) => finishNote(item.id, t)} />
    }
  }

  const dimmed = (k: Filter | 'decor') => filter !== 'all' && k !== filter
  const empty = ch.items.length === 0

  const hint = (
    <p id={hintId} className="visually-hidden">
      {phone ? 'Press Delete to remove it.' : 'Drag it, or use the arrow keys, to move it. Delete removes it.'}
    </p>
  )

  /* ── phones: a tidy list by kind, no dragging ── */
  if (phone) {
    const groups: [Filter, string][] = [
      ['material', 'Materials'],
      ['look', 'Looks'],
      ['sketch', 'Sketches'],
      ['samples', 'Samples'],
      ['note', 'Notes'],
    ]
    let matIndex = -1
    return (
      <div className={styles.list} style={{ ['--u' as string]: '10px' }}>
        {hint}
        {empty && <p className={styles.emptyPage}>this page is empty: use + add, or save from anywhere on Fabrifind</p>}
        {groups.map(([k, title]) => {
          const these = k === 'samples' ? [] : numbered.filter((x) => x.item.type === k)
          if (k === 'samples' ? !rows.length : !these.length) return null
          return (
            <section key={k} className={styles.group} data-dim={dimmed(k) || undefined} aria-label={title}>
              <h3 className={styles.groupTitle}>{title}</h3>
              {k === 'samples' ? (
                <div className={styles.listItem}>
                  <SamplesCard rows={rows} />
                </div>
              ) : (
                these.map(({ item, n }) => {
                  if (item.type === 'material') matIndex++
                  const clickable = item.type !== 'sketch'
                  return (
                    <div key={item.id} className={styles.listItem} data-id={item.id}>
                      <div
                        className={styles.hit}
                        role={clickable ? 'button' : 'group'}
                        tabIndex={0}
                        aria-label={ariaLabel(item, brand, n)}
                        aria-describedby={hintId}
                        onClick={() => editing !== item.id && open(item)}
                        onKeyDown={(e) => {
                          if (e.target !== e.currentTarget) return
                          if ((e.key === 'Enter' || e.key === ' ') && clickable) {
                            e.preventDefault()
                            open(item)
                          } else if (e.key === 'Delete' || e.key === 'Backspace') {
                            e.preventDefault()
                            removeItem(ch.id, item.id)
                          }
                        }}
                      >
                        {body(item, n, item.type === 'material' ? matIndex : 0)}
                      </div>
                      <button type="button" className={styles.remove} aria-label={`Remove ${ariaLabel(item, brand, n)}`} onClick={() => removeItem(ch.id, item.id)}>
                        ×
                      </button>
                    </div>
                  )
                })
              )}
            </section>
          )
        })}
      </div>
    )
  }

  /* ── desktop and tablet: the collage ── */
  const piece = (id: string, content: ReactNode, extra: Partial<PieceProps> & { label: string; clickable: boolean }) => {
    const pos = positions[id]
    const size = sizes.get(id)
    if (!pos || !size) return null
    return (
      <Piece
        key={id}
        id={id}
        at={fromPos(pos)}
        size={size}
        z={pos.z ?? 0}
        maxY={H + 10}
        canvas={canvas}
        dim={dimmed(kindOf(id, ch.items))}
        hintId={hintId}
        onMove={(x, y) => setPositions(ch.id, { [id]: { ...toPos(x, y), z: pos.z && pos.z >= topZ ? pos.z : topZ + 1 } })}
        {...extra}
      >
        {content}
      </Piece>
    )
  }

  let mi = -1
  return (
    <div className={styles.frame}>
      {hint}
      <div
        ref={canvas}
        className={styles.canvas}
        data-tidying={tidying || undefined}
        style={{ height: `calc(var(--u) * ${H})`, minHeight: `calc(var(--u) * ${BASE_H})` }}
      >
        {hasMaterials && (
          <p className={styles.section} data-dim={dimmed('material') || undefined} aria-hidden="true">
            materials
          </p>
        )}

        {(words.left.length > 0 || words.right.length > 0 || hasMaterials) && (
          <>
            <ul className={`${styles.words} ${styles.wordsL}`} aria-label="Mood words" data-dim={filter !== 'all' || undefined}>
              {words.left.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
            <ul className={`${styles.words} ${styles.wordsR}`} aria-label="More mood words" data-dim={filter !== 'all' || undefined}>
              {words.right.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
            <div className={styles.wordsEdit}>
              <button type="button" className={styles.textBtn} aria-expanded={wordsOpen} onClick={() => setWordsOpen((o) => !o)}>
                edit words
              </button>
              {wordsOpen && <WordsEditor chapter={ch} onClose={() => setWordsOpen(false)} />}
            </div>
          </>
        )}

        {empty && <p className={styles.emptyPage}>this page is empty: use + add, or save from anywhere on Fabrifind</p>}

        {numbered.map(({ item, n }) => {
          if (item.type === 'material') mi++
          return piece(item.id, body(item, n, item.type === 'material' ? mi : 0), {
            label: ariaLabel(item, brand, n),
            clickable: item.type !== 'sketch',
            locked: editing === item.id,
            onActivate: () => open(item),
            onRemove: () => removeItem(ch.id, item.id),
            className: item.type === 'note' ? styles.notePiece : undefined,
          })
        })}

        {rows.length > 0 &&
          piece(SAMPLES_ID, <SamplesCard rows={rows} />, {
            label: `Samples: ${rows.length} requested`,
            clickable: true,
            onActivate: () => navigate('/sample-bag'),
          })}

        {piece(DECOR.seal, <WaxSeal />, { label: 'Wax seal', clickable: false })}
        {DECOR.pearls.map((id, k) => piece(id, <Pearl />, { label: `Pearl ${k + 1}`, clickable: false, className: styles.pearlPiece }))}

        <div className={styles.foot}>
          <InlineEdit
            value={ch.caption ?? ''}
            placeholder="write one line about this chapter"
            label="Page caption"
            className={styles.captionLine}
            inputClassName={styles.captionInput}
            onSave={(caption) => updateChapter(ch.id, { caption })}
          />
          {first && (
            <span className={styles.bigWord} aria-hidden="true">
              {first}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
