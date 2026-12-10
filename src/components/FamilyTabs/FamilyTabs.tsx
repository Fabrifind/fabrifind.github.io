import { useRef, type KeyboardEvent } from 'react'
import styles from './FamilyTabs.module.css'

type Props = { options: string[]; active: string; onChange: (v: string) => void; controls: string }

/** Family tabs; the active one gets a stitched underline. Arrow keys move between them. */
export function FamilyTabs({ options, active, onChange, controls }: Props) {
  const list = useRef<HTMLDivElement>(null)

  const onKeyDown = (e: KeyboardEvent) => {
    const i = options.indexOf(active)
    const next =
      e.key === 'ArrowRight'
        ? (i + 1) % options.length
        : e.key === 'ArrowLeft'
          ? (i - 1 + options.length) % options.length
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? options.length - 1
              : -1
    if (next < 0) return
    e.preventDefault()
    onChange(options[next])
    list.current?.querySelectorAll<HTMLButtonElement>('[role=tab]')[next]?.focus()
  }

  return (
    <div ref={list} className={styles.tabs} role="tablist" aria-label="Families" onKeyDown={onKeyDown}>
      {options.map((o) => {
        const on = o === active
        return (
          <button
            key={o}
            type="button"
            role="tab"
            aria-selected={on}
            aria-controls={controls}
            tabIndex={on ? 0 : -1}
            className={styles.tab}
            onClick={() => onChange(o)}
          >
            {o}
          </button>
        )
      })}
    </div>
  )
}
