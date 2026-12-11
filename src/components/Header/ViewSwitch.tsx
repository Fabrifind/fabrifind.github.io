import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { getMe, setMe } from '../../community/me'
import { useWelcome } from '../../welcome/WelcomeContext'
import { getTag, saveTag, useTag, type Role } from '../../welcome/tag'
import { CheckIcon } from '../icons/icons'
import styles from './ViewSwitch.module.css'

/*
 * "Viewing as": the role switch under the profile badge (and first in the phone menu).
 * The role lives in the welcome tag (saveTag); WelcomeContext turns it into the browsing
 * mode, so Results, availability tags and material stories follow straight away.
 */

type View = 'student' | 'brand'

const VIEWS: { value: View; title: string; note: string }[] = [
  { value: 'student', title: 'Design student', note: 'Full material story: how it’s made, how it behaves, all the data.' },
  { value: 'brand', title: 'Brand or designer', note: 'Bulk and small-cut availability, minimum orders, lead times.' },
]

const viewOf = (role: Role | null): View | null => (role === 'student' || role === 'brand' ? role : null)

/** "Student" · "Brand" · null for guests */
export function useViewLabel() {
  const view = viewOf(useTag().role)
  return {
    view,
    short: view === 'student' ? 'Student' : view === 'brand' ? 'Brand' : null,
    long: view === 'student' ? 'design student' : view === 'brand' ? 'brand or designer' : null,
  }
}

function chooseView(v: View) {
  const t = getTag()
  if (t.role !== v) {
    // the "working on" answers belong to the old role
    saveTag({ ...t, role: v, working: null, done: true, skipped: false })
  }
  const me = getMe()
  if (me) setMe({ ...me, role: v === 'student' ? 'student' : me.role === 'designer' ? 'designer' : 'brand' })
}

/** The heading, the two views and "Edit my answers". Arrow keys move between them. */
export function ViewChoices({ onDone, onEdit, id }: { onDone: () => void; onEdit: () => void; id?: string }) {
  const { view } = useViewLabel()
  const list = useRef<HTMLDivElement>(null)

  // open on the current view (or the first one)
  useEffect(() => {
    const items = list.current?.querySelectorAll<HTMLElement>('[data-item]')
    if (!items?.length) return
    const at = Math.max(0, VIEWS.findIndex((o) => o.value === view))
    items[at].focus()
    // only on opening
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const onKey = (e: KeyboardEvent) => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return
    const items = Array.from(list.current?.querySelectorAll<HTMLElement>('[data-item]') ?? [])
    const i = items.indexOf(document.activeElement as HTMLElement)
    const n = items.length
    const next =
      e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : e.key === 'ArrowDown' ? (i + 1) % n : (i - 1 + n) % n
    e.preventDefault()
    items[next]?.focus()
  }

  return (
    <div ref={list} id={id} className={styles.choices} role="menu" aria-labelledby={id ? `${id}-title` : undefined} onKeyDown={onKey}>
      <p className={styles.heading} id={id ? `${id}-title` : undefined}>
        Viewing as
      </p>
      {VIEWS.map((o) => {
        const on = o.value === view
        return (
          <button
            key={o.value}
            type="button"
            role="menuitemradio"
            aria-checked={on}
            data-item
            className={`${styles.option} ${on ? styles.on : ''}`}
            onClick={() => {
              chooseView(o.value)
              onDone()
            }}
          >
            <span className={styles.optionText}>
              <span className={styles.optionTitle}>{o.title}</span>
              <span className={styles.optionNote}>{o.note}</span>
            </span>
            <span className={styles.check} aria-hidden="true">
              {on && <CheckIcon size={16} />}
            </span>
          </button>
        )
      })}
      <button type="button" role="menuitem" data-item className={styles.edit} onClick={onEdit}>
        Edit my answers
      </button>
    </div>
  )
}

/** The caption under the profile badge on wide screens, with its dropdown. */
export function ViewSwitch() {
  const { short, long } = useViewLabel()
  const { openTag } = useWelcome()
  const [open, setOpen] = useState(false)
  const wrap = useRef<HTMLDivElement>(null)
  const btn = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        btn.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div
      ref={wrap}
      className={styles.wrap}
      onBlur={(e) => {
        if (open && !e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false)
      }}
    >
      <button
        ref={btn}
        type="button"
        className={styles.caption}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? 'view-menu' : undefined}
        aria-label={long ? `Viewing as ${long}. Change view` : 'Set your view'}
        onClick={() => setOpen((v) => !v)}
      >
        {short ?? 'Set your view'}
        <span className={styles.chevron} aria-hidden="true">
          ▾
        </span>
      </button>
      {open && (
        <div className={styles.menu}>
          <ViewChoices
            id="view-menu"
            onDone={() => {
              setOpen(false)
              btn.current?.focus()
            }}
            onEdit={() => {
              setOpen(false)
              openTag(1)
            }}
          />
        </div>
      )}
    </div>
  )
}
