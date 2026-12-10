import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import type { Chapter } from './store'
import styles from './Diary.module.css'

/* ─────────────────────────── edit in place ─────────────────────────── */

type EditProps = {
  value: string
  placeholder: string
  label: string
  onSave: (v: string) => void
  className?: string
  inputClassName?: string
  /** what shows when not editing; defaults to the value */
  children?: ReactNode
  multiline?: boolean
  /** an empty answer isn't allowed (the chapter name) */
  required?: boolean
}

/** Text that turns into an input on click: Enter or leaving it saves, Esc cancels. */
export function InlineEdit({ value, placeholder, label, onSave, className = '', inputClassName = '', children, multiline, required }: EditProps) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value)
  const btn = useRef<HTMLButtonElement>(null)
  const done = useRef(false)

  const start = () => {
    setDraft(value)
    done.current = false
    setEditing(true)
  }
  const finish = (keep: boolean) => {
    if (done.current) return
    done.current = true
    const v = draft.trim()
    if (keep && (v || !required) && v !== value) onSave(v)
    setEditing(false)
    window.setTimeout(() => btn.current?.focus({ preventScroll: true }), 0)
  }
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      finish(true)
    } else if (e.key === 'Escape') {
      e.preventDefault()
      finish(false)
    }
  }

  if (editing) {
    const common = {
      className: `${styles.editInput} ${inputClassName}`,
      'aria-label': label,
      value: draft,
      placeholder,
      autoFocus: true,
      onKeyDown: onKey,
      onBlur: () => finish(true),
    }
    return multiline ? (
      <textarea {...common} rows={2} onChange={(e) => setDraft(e.target.value)} />
    ) : (
      <input {...common} onChange={(e) => setDraft(e.target.value)} />
    )
  }
  return (
    <button ref={btn} type="button" className={`${styles.editable} ${className}`} onClick={start} aria-label={`${label}: ${value || 'empty'}. Edit`}>
      {value ? (children ?? value) : <span className={styles.placeholder}>{placeholder}</span>}
    </button>
  )
}

/* ─────────────────────────── tabs ─────────────────────────── */

type TabsProps = {
  chapters: Chapter[]
  activeId: string
  onOpen: (id: string) => void
  onNew: () => void
  onDelete: (c: Chapter) => void
  panelId: string
}

/** One angled tab per chapter (the open one in front), then a faded "+ new chapter". */
export function ChapterTabs({ chapters, activeId, onOpen, onNew, onDelete, panelId }: TabsProps) {
  const [menu, setMenu] = useState<{ top: number; left: number } | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const id = useId()

  useEffect(() => {
    if (!menu) return
    const down = (e: PointerEvent) => !menuRef.current?.contains(e.target as Node) && setMenu(null)
    const key = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && setMenu(null)
    const away = () => setMenu(null)
    window.addEventListener('scroll', away, { passive: true })
    window.addEventListener('pointerdown', down)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('pointerdown', down)
      window.removeEventListener('keydown', key)
      window.removeEventListener('scroll', away)
    }
  }, [menu])
  useEffect(() => setMenu(null), [activeId])

  const onKey = (e: KeyboardEvent, i: number) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!step) return
    e.preventDefault()
    const next = chapters[(i + step + chapters.length) % chapters.length]
    onOpen(next.id)
    window.setTimeout(() => document.getElementById(`${id}-${next.id}`)?.focus(), 0)
  }

  return (
    <div className={styles.tabs}>
      <div role="tablist" aria-label="Chapters" className={styles.tabList}>
        {chapters.map((c, i) => {
          const on = c.id === activeId
          return (
            <div key={c.id} className={styles.tabWrap} data-on={on || undefined}>
              <button
                id={`${id}-${c.id}`}
                type="button"
                role="tab"
                aria-selected={on}
                aria-controls={panelId}
                tabIndex={on ? 0 : -1}
                className={styles.tab}
                title={c.name}
                onClick={() => onOpen(c.id)}
                onKeyDown={(e) => onKey(e, i)}
              >
                Chapter {c.number}
              </button>
              {on && (
                <div className={styles.moreWrap} ref={menuRef}>
                  <button
                    type="button"
                    className={styles.more}
                    aria-label={`More for Chapter ${c.number}`}
                    aria-expanded={!!menu}
                    aria-haspopup="menu"
                    onClick={(e) => {
                      const r = e.currentTarget.getBoundingClientRect()
                      setMenu((m) => (m ? null : { top: r.bottom + 6, left: r.left }))
                    }}
                  >
                    <span aria-hidden="true">⋯</span>
                  </button>
                  {menu && (
                    <div role="menu" className={styles.menu} style={{ top: menu.top, left: menu.left }}>
                      <button
                        type="button"
                        role="menuitem"
                        autoFocus
                        className={styles.menuItem}
                        onClick={() => {
                          setMenu(null)
                          onDelete(c)
                        }}
                      >
                        delete chapter
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>
      <button type="button" className={styles.newTab} onClick={onNew}>
        + new chapter
      </button>
    </div>
  )
}

/* ─────────────────────────── spiral rings ─────────────────────────── */

const RINGS = [7, 15.5, 24, 32.5, 66, 74.5, 83, 91.5]

/** Metal rings joining the cover to the page. */
export function SpiralRings() {
  const id = useId()
  return (
    <div className={styles.rings} aria-hidden="true">
      {RINGS.map((x, i) => (
        <svg key={x} className={styles.ring} data-mid={[1, 2, 5, 6].includes(i) || undefined} style={{ left: `${x}%` }} viewBox="0 0 30 92" width="30" height="92">
          <defs>
            <linearGradient id={`${id}-m`} x1="0" x2="1" y1="0" y2="0">
              <stop offset="0" stopColor="var(--ring-dark)" />
              <stop offset="0.3" stopColor="var(--ring-light)" />
              <stop offset="0.55" stopColor="var(--ring-mid)" />
              <stop offset="0.8" stopColor="var(--ring-light)" />
              <stop offset="1" stopColor="var(--ring-dark)" />
            </linearGradient>
          </defs>
          {/* the punched holes, one in the cover and one in the page */}
          <ellipse cx="15" cy="8" rx="4.2" ry="3.4" fill="rgba(var(--ink-rgb), 0.35)" />
          <ellipse cx="15" cy="84" rx="4.6" ry="3.8" fill="rgba(var(--ink-rgb), 0.55)" />
          {/* the wire: a long loop, its far side a little darker */}
          <ellipse cx="15" cy="46" rx="10" ry="39" fill="none" stroke="var(--ring-dark)" strokeWidth="1.2" opacity="0.35" transform="translate(0.8 1.2)" />
          <ellipse cx="15" cy="46" rx="10" ry="39" fill="none" stroke={`url(#${id}-m)`} strokeWidth="3.2" />
          <ellipse cx="13.6" cy="44" rx="8" ry="35" fill="none" stroke="var(--white)" strokeOpacity="0.55" strokeWidth="0.8" strokeDasharray="0 18 40 200" />
        </svg>
      ))}
    </div>
  )
}

/* ─────────────────────────── the cover ─────────────────────────── */

type CoverProps = {
  chapter: Chapter
  counts: { looks: number; materials: number; samples: number }
  onChange: (patch: Partial<Pick<Chapter, 'name' | 'brief' | 'feel'>>) => void
}

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).toUpperCase()

/** The chapter's cover: its name very large, the brief, counts and how it should feel. */
export function DiaryCover({ chapter: c, counts, onChange }: CoverProps) {
  const [first, ...rest] = c.name.split(/\s+/)
  return (
    <div className={styles.cover} data-cover={c.cover}>
      <div className={styles.coverLeft}>
        <p className={styles.kicker}>Fabrifind · Collection Diary</p>
        <h2 className={styles.name}>
          <InlineEdit
            value={c.name}
            placeholder="name this chapter"
            label="Chapter name"
            required
            className={styles.nameBtn}
            inputClassName={styles.nameInput}
            onSave={(name) => onChange({ name })}
          >
            <span className={styles.nameFirst}>{first}</span>
            {rest.length > 0 && <span className={styles.nameRest}>{rest.join(' ')}</span>}
          </InlineEdit>
        </h2>
        <InlineEdit
          value={c.brief}
          placeholder="add a short brief"
          label="Brief"
          multiline
          className={styles.brief}
          inputClassName={styles.briefInput}
          onSave={(brief) => onChange({ brief })}
        />
        <p className={styles.counts}>
          <span>{counts.looks} {counts.looks === 1 ? 'look' : 'looks'}</span>
          <span>{counts.materials} {counts.materials === 1 ? 'material' : 'materials'}</span>
          <span>{counts.samples} {counts.samples === 1 ? 'sample' : 'samples'}</span>
          <span>started {fmtDate(c.createdAt)}</span>
        </p>
      </div>
      <div className={styles.coverRight}>
        <p className={styles.feelQ}>What should it feel like?</p>
        <InlineEdit
          value={c.feel}
          placeholder="how should it feel?"
          label="What should it feel like"
          className={styles.feel}
          inputClassName={styles.feelInput}
          onSave={(feel) => onChange({ feel })}
        />
      </div>
    </div>
  )
}

/** No chapters yet: a closed diary with a way in. */
export function EmptyDiary({ onNew }: { onNew: () => void }) {
  return (
    <div className={styles.empty}>
      <div className={styles.closed} data-cover="sage">
        <p className={styles.kicker}>Fabrifind · Collection Diary</p>
        <h2 className={styles.emptyTitle}>
          <span className={styles.nameFirst}>Start your</span> <span className={styles.nameRest}>first chapter</span>
        </h2>
        <button type="button" className={styles.emptyBtn} onClick={onNew}>
          + new chapter
        </button>
      </div>
      <p className={styles.emptyLine}>Save materials, looks and sketches from anywhere on Fabrifind and they’ll gather here.</p>
    </div>
  )
}
