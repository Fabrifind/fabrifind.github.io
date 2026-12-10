import { heroPhotoUrl } from '../../fabric/texture'
import { useId, useMemo, useState, type KeyboardEvent } from 'react'
import { materials } from '../../data/materials'
import { MaterialChip } from './Bits'
import ui from './ui.module.css'
import styles from './Form.module.css'

/** Type to find materials from the library; picked ones show as removable chips. */
export function MaterialPicker({ value, onChange }: { value: string[]; onChange: (ids: string[]) => void }) {
  const id = useId()
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)

  const options = useMemo(() => {
    const t = q.trim().toLowerCase()
    return materials
      .filter((m) => !value.includes(m.id))
      .filter((m) => !t || `${m.name} ${m.alsoCalled} ${m.family}`.toLowerCase().includes(t))
      .slice(0, 6)
  }, [q, value])

  const pick = (mid: string) => {
    onChange([...value, mid])
    setQ('')
    setActive(0)
  }

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setOpen(true)
      setActive((a) => Math.min(a + 1, options.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => Math.max(a - 1, 0))
    } else if (e.key === 'Enter' && open && options[active]) {
      e.preventDefault()
      pick(options[active].id)
    } else if (e.key === 'Escape' && open) {
      e.stopPropagation()
      setOpen(false)
    } else if (e.key === 'Backspace' && !q && value.length) {
      onChange(value.slice(0, -1))
    }
  }

  const listId = `${id}-list`
  const showList = open && options.length > 0

  return (
    <div className={styles.picker}>
      <label className={ui.label} htmlFor={`${id}-input`}>
        Material tags
      </label>
      {value.length > 0 && (
        <div className={styles.picked}>
          {value.map((mid) => (
            <MaterialChip key={mid} id={mid} onRemove={() => onChange(value.filter((x) => x !== mid))} />
          ))}
        </div>
      )}
      <input
        id={`${id}-input`}
        className={ui.field}
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList ? `${id}-opt-${active}` : undefined}
        placeholder="search hemp, eri silk, khadi…"
        value={q}
        autoComplete="off"
        onChange={(e) => {
          setQ(e.target.value)
          setOpen(true)
          setActive(0)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => window.setTimeout(() => setOpen(false), 120)}
        onKeyDown={onKey}
      />
      {showList && (
        <ul id={listId} role="listbox" className={styles.options} aria-label="Materials">
          {options.map((m, i) => (
            <li
              key={m.id}
              id={`${id}-opt-${i}`}
              role="option"
              aria-selected={i === active}
              className={i === active ? styles.optionActive : styles.option}
              onMouseDown={(e) => {
                e.preventDefault()
                pick(m.id)
              }}
              onMouseEnter={() => setActive(i)}
            >
              <span className={styles.optSwatch} style={{ backgroundImage: `url(${heroPhotoUrl(m.id)})` }} aria-hidden="true" />
              {m.name}
              <span className={styles.optFamily}>{m.family}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
