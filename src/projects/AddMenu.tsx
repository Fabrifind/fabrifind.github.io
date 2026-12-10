import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { materials, searchTerms } from '../data/materials'
import { FabricSwatch } from '../components/FabricSwatch/FabricSwatch'
import { useProjects } from './ProjectsContext'
import { fileToSketch } from './image'
import type { Chapter } from './store'
import styles from './AddMenu.module.css'

type Props = {
  chapter: Chapter
  brand: boolean
  /** a new note was added: start typing in it */
  onNote: (id: string) => void
}

/** "+ add": a small paper popover with what can go on the page. */
export function AddMenu({ chapter, brand, onNote }: Props) {
  const { addItem, toast } = useProjects()
  const [open, setOpen] = useState(false)
  const [view, setView] = useState<'menu' | 'material'>('menu')
  const [query, setQuery] = useState('')
  const [picked, setPicked] = useState<string | null>(null)
  const [usedFor, setUsedFor] = useState('')
  const wrap = useRef<HTMLDivElement>(null)
  const btn = useRef<HTMLButtonElement>(null)
  const file = useRef<HTMLInputElement>(null)
  const id = useId()

  const close = (focus = true) => {
    setOpen(false)
    setView('menu')
    setQuery('')
    setPicked(null)
    setUsedFor('')
    if (focus) btn.current?.focus({ preventScroll: true })
  }

  useEffect(() => {
    if (!open) return
    const down = (e: PointerEvent) => !wrap.current?.contains(e.target as Node) && close(false)
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      close()
    }
    window.addEventListener('pointerdown', down)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('pointerdown', down)
      window.removeEventListener('keydown', key)
    }
  })

  // first control in the popover gets focus as it opens or changes view
  useEffect(() => {
    if (open) wrap.current?.querySelector<HTMLElement>('[data-pop] input, [data-pop] button, [data-pop] a')?.focus()
  }, [open, view])

  const found = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = q ? materials.filter((m) => searchTerms(m).some((t) => t.toLowerCase().includes(q))) : materials
    return list.slice(0, 8)
  }, [query])

  const addNote = (kind: 'note' | 'faculty' | 'supplier') => {
    const item = addItem(chapter.id, { type: 'note', text: '', kind })
    close(false)
    if (item) onNote(item.id)
  }

  const addMaterial = () => {
    if (!picked) return
    const dupe = chapter.items.some((i) => i.type === 'material' && i.materialId === picked)
    if (dupe) toast({ text: 'that material is already on this page' })
    else if (addItem(chapter.id, { type: 'material', materialId: picked, usedFor: usedFor.trim() || undefined }))
      toast({ text: 'added to the page' })
    close()
  }

  const onFile = async (f: File | undefined) => {
    if (!f) return
    close()
    try {
      const image = await fileToSketch(f)
      if (addItem(chapter.id, { type: 'sketch', image, fabric: null })) toast({ text: 'sketch added to the page' })
    } catch {
      toast({ text: 'that file isn’t an image we can open' })
    }
  }

  return (
    <div className={styles.wrap} ref={wrap}>
      <button
        ref={btn}
        type="button"
        className={styles.addBtn}
        aria-expanded={open}
        aria-controls={open ? `${id}-pop` : undefined}
        onClick={() => (open ? close() : setOpen(true))}
      >
        + add
      </button>
      <input
        ref={file}
        type="file"
        accept="image/*"
        className="visually-hidden"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          onFile(e.target.files?.[0])
          e.target.value = ''
        }}
      />
      {open && (
        <div id={`${id}-pop`} className={styles.pop} data-pop role="dialog" aria-label="Add to this page">
          {view === 'menu' ? (
            <ul className={styles.menu}>
              <li>
                <button type="button" onClick={() => setView('material')}>
                  material <span>pick from the library</span>
                </button>
              </li>
              <li>
                <button type="button" onClick={() => addNote('note')}>
                  note <span>a lined note</span>
                </button>
              </li>
              <li>
                <button type="button" onClick={() => addNote(brand ? 'supplier' : 'faculty')}>
                  {brand ? 'supplier note' : 'faculty note'} <span>a pink sticky</span>
                </button>
              </li>
              <li>
                <button type="button" onClick={() => file.current?.click()}>
                  sketch <span>upload an image</span>
                </button>
              </li>
              <li>
                <Link to="/try-on" onClick={() => close(false)}>
                  look <span>make one in Try It On →</span>
                </Link>
              </li>
            </ul>
          ) : (
            <form
              className={styles.picker}
              onSubmit={(e) => {
                e.preventDefault()
                addMaterial()
              }}
            >
              <button type="button" className={styles.back} onClick={() => setView('menu')}>
                ← back
              </button>
              <label className={styles.kicker} htmlFor={`${id}-q`}>
                find a material
              </label>
              <input
                id={`${id}-q`}
                className={styles.input}
                value={query}
                placeholder="tencel, linen, khadi…"
                autoComplete="off"
                onChange={(e) => setQuery(e.target.value)}
              />
              <div className={styles.results} role="radiogroup" aria-label="Materials">
                {found.length === 0 && <p className={styles.none}>nothing by that name</p>}
                {found.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    role="radio"
                    aria-checked={picked === m.id}
                    className={styles.result}
                    onClick={() => setPicked(m.id)}
                  >
                    <FabricSwatch id={m.id} pinked={false} className={styles.thumb} />
                    <span>{m.name}</span>
                  </button>
                ))}
              </div>
              <label className={styles.kicker} htmlFor={`${id}-for`}>
                used for <span className={styles.optional}>(optional)</span>
              </label>
              <input
                id={`${id}-for`}
                className={styles.input}
                value={usedFor}
                placeholder="e.g. slip dress"
                onChange={(e) => setUsedFor(e.target.value)}
              />
              <div className={styles.buttons}>
                <button type="submit" className={styles.solid} disabled={!picked}>
                  add to page
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  )
}
