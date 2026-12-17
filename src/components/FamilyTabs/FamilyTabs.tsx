import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { FilterIcon } from '../icons/icons'
import styles from './FamilyTabs.module.css'

type Props = { options: string[]; active: string; onChange: (v: string) => void; controls: string }

/**
 * "All" stays as a stitched tab; every other family sits in a Filter dropdown
 * beside it, so the row reads as a filter rather than a line of headings.
 * options[0] is the "All" choice.
 */
export function FamilyTabs({ options, active, onChange, controls }: Props) {
  const [all, ...families] = options
  const [open, setOpen] = useState(false)
  const wrap = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const picked = active !== all

  // close on a click outside
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  // on open, focus the chosen family (or the first)
  useEffect(() => {
    if (!open) return
    const items = list.current?.querySelectorAll<HTMLButtonElement>('[role=menuitemradio]')
    const i = Math.max(0, families.indexOf(active))
    items?.[i]?.focus({ preventScroll: true })
    items?.[i]?.scrollIntoView({ block: 'nearest' })
  }, [open])

  const choose = (f: string) => {
    onChange(f)
    setOpen(false)
    trigger.current?.focus()
  }

  const onMenuKey = (e: KeyboardEvent) => {
    const items = Array.from(list.current?.querySelectorAll<HTMLButtonElement>('[role=menuitemradio]') ?? [])
    const i = items.indexOf(document.activeElement as HTMLButtonElement)
    let next = -1
    if (e.key === 'ArrowDown') next = (i + 1) % items.length
    else if (e.key === 'ArrowUp') next = (i - 1 + items.length) % items.length
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = items.length - 1
    else if (e.key === 'Escape' || e.key === 'Tab') {
      if (e.key === 'Escape') e.preventDefault()
      setOpen(false)
      if (e.key === 'Escape') trigger.current?.focus()
      return
    }
    if (next < 0) return
    e.preventDefault()
    items[next]?.focus()
  }

  return (
    <div ref={wrap} className={styles.bar}>
      <button
        type="button"
        className={styles.tab}
        aria-pressed={!picked}
        aria-controls={controls}
        onClick={() => onChange(all)}
      >
        {all}
      </button>

      <button
        ref={trigger}
        type="button"
        className={styles.filter}
        data-picked={picked || undefined}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={picked ? `Filter by fibre type: ${active}` : 'Filter by fibre type'}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' && !open) {
            e.preventDefault()
            setOpen(true)
          }
        }}
      >
        <FilterIcon size={16} />
        <span className={styles.filterText}>{picked ? active : 'Filter'}</span>
        <span className={styles.chev} data-open={open || undefined} aria-hidden="true" />
      </button>

      {open && (
        <div className={styles.panel}>
          <p className={styles.panelTitle} aria-hidden="true">
            Fibre type
          </p>
          <ul ref={list} role="menu" aria-label="Fibre type" className={styles.menu} onKeyDown={onMenuKey}>
            {families.map((f) => (
              <li key={f} role="none">
                <button
                  type="button"
                  role="menuitemradio"
                  aria-checked={f === active}
                  aria-controls={controls}
                  tabIndex={-1}
                  className={styles.option}
                  onClick={() => choose(f)}
                >
                  <span className={styles.dot} aria-hidden="true" />
                  {f}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
