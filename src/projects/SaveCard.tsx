import { useId, useState } from 'react'
import { byId } from '../data/materials'
import { PaperDialog } from './PaperDialog'
import { chapterTitle, COVERS, type Chapter, type Cover } from './store'
import type { SaveRequest } from './ProjectsContext'
import styles from './SaveCard.module.css'

type Props = {
  request: SaveRequest
  chapters: Chapter[]
  defaultId: string | null
  onRename: (id: string, name: string) => void
  onSave: (choice: { chapterId: string | null; newName: string; cover: Cover; usedFor: string }) => boolean
  onClose: () => void
}

export function counts(c: Chapter) {
  const n = (t: string) => c.items.filter((i) => i.type === t).length
  return { looks: n('look'), materials: n('material'), sketches: n('sketch'), notes: n('note') }
}

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`

/** "Save to which chapter?": pick a chapter or start one, then save. */
export function SaveCard({ request, chapters, defaultId, onRename, onSave, onClose }: Props) {
  const id = useId()
  const onlyNew = request.kind === 'new-chapter' || chapters.length === 0
  const [selected, setSelected] = useState<string | 'new'>(onlyNew ? 'new' : (defaultId ?? chapters[0].id))
  const [newName, setNewName] = useState('')
  const [cover, setCover] = useState<Cover>(chapters.length === 0 ? 'sage' : 'rose')
  const [usedFor, setUsedFor] = useState('')
  const [renaming, setRenaming] = useState<{ id: string; text: string } | null>(null)

  const material = request.kind === 'material' ? byId(request.materialId) : null
  const title = request.kind === 'new-chapter' ? 'Start a new chapter' : 'Save to which chapter?'

  const finishRename = (keep: boolean) => {
    if (keep && renaming?.text.trim()) onRename(renaming.id, renaming.text.trim())
    setRenaming(null)
  }

  const save = () =>
    onSave({
      chapterId: selected === 'new' ? null : selected,
      newName: newName.trim() || (chapters.length === 0 ? 'My first collection' : ''),
      cover,
      usedFor,
    })

  return (
    <PaperDialog labelledBy={`${id}-t`} onClose={onClose} initialFocus={onlyNew ? `#${CSS.escape(id)}-name` : undefined}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <h2 id={`${id}-t`} className={styles.title}>
          {title}
        </h2>
        {material && <p className={styles.what}>{material.name}</p>}

        {!onlyNew && (
          <div className={styles.list} role="radiogroup" aria-label="Chapters">
            {chapters.map((c) => {
              const n = counts(c)
              const on = selected === c.id
              const editing = renaming?.id === c.id
              return (
                <div key={c.id} className={styles.row} data-on={on || undefined}>
                  <span className={styles.chip} data-cover={c.cover} aria-hidden="true" />
                  {editing ? (
                    <input
                      className={styles.renameInput}
                      aria-label={`Rename Chapter ${c.number}`}
                      value={renaming.text}
                      autoFocus
                      data-own-esc="1"
                      onChange={(e) => setRenaming({ id: c.id, text: e.target.value })}
                      onBlur={() => finishRename(true)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          finishRename(true)
                        }
                        if (e.key === 'Escape') {
                          e.preventDefault()
                          finishRename(false)
                        }
                      }}
                    />
                  ) : (
                    <button
                      type="button"
                      role="radio"
                      aria-checked={on}
                      className={styles.pick}
                      onClick={() => setSelected(c.id)}
                    >
                      <span className={styles.name}>{chapterTitle(c)}</span>
                      <span className={styles.meta}>
                        {plural(n.looks, 'look')} · {plural(n.materials, 'material')}
                      </span>
                    </button>
                  )}
                  {!editing && (
                    <button
                      type="button"
                      className={styles.rename}
                      aria-label={`Rename Chapter ${c.number} · ${c.name}`}
                      onClick={() => setRenaming({ id: c.id, text: c.name })}
                    >
                      rename
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        )}

        <fieldset className={styles.newBlock} data-on={selected === 'new' || undefined}>
          {!onlyNew ? (
            <legend className={styles.kicker}>
              <button
                type="button"
                role="radio"
                aria-checked={selected === 'new'}
                className={styles.kickerBtn}
                onClick={() => setSelected('new')}
              >
                or start a new chapter
              </button>
            </legend>
          ) : (
            <legend className={styles.kicker}>{chapters.length ? 'a new chapter' : 'your first chapter'}</legend>
          )}
          <label className="visually-hidden" htmlFor={`${id}-name`}>
            New chapter name
          </label>
          <input
            id={`${id}-name`}
            className={styles.input}
            placeholder={chapters.length ? 'name it, e.g. Festive edit' : 'name it, e.g. Summer Collection'}
            value={newName}
            onChange={(e) => {
              setNewName(e.target.value)
              if (e.target.value) setSelected('new')
            }}
            onFocus={() => setSelected('new')}
          />
          <div className={styles.dots} role="radiogroup" aria-label="Cover colour">
            {COVERS.map((c) => (
              <button
                key={c.id}
                type="button"
                role="radio"
                aria-checked={cover === c.id}
                aria-label={`${c.name} cover`}
                title={c.name}
                className={styles.dot}
                data-cover={c.id}
                onClick={() => {
                  setCover(c.id)
                  setSelected('new')
                }}
              />
            ))}
          </div>
        </fieldset>

        {request.kind === 'material' && (
          <div className={styles.usedFor}>
            <label className={styles.kicker} htmlFor={`${id}-for`}>
              used for <span className={styles.optional}>(optional)</span>
            </label>
            <input
              id={`${id}-for`}
              className={styles.input}
              placeholder="e.g. slip dress"
              value={usedFor}
              onChange={(e) => setUsedFor(e.target.value)}
            />
          </div>
        )}

        <div className={styles.buttons}>
          <button type="button" className={styles.cancel} onClick={onClose}>
            cancel
          </button>
          <button type="submit" className={styles.save}>
            {request.kind === 'new-chapter' ? 'start' : 'save'}
          </button>
        </div>
      </form>
    </PaperDialog>
  )
}
