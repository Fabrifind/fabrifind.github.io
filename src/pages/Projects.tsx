import { useEffect, useId, useMemo, useState } from 'react'
import { useReducedMotion } from 'framer-motion'
import { useMode } from '../mode/ModeContext'
import { useSaved } from '../saved/SavedContext'
import { useProjects } from '../projects/ProjectsContext'
import { ChapterTabs, DiaryCover, EmptyDiary, SpiralRings } from '../projects/Diary'
import { Collage, type Filter } from '../projects/Collage'
import { AddMenu } from '../projects/AddMenu'
import { sampleRows } from '../projects/Pieces'
import { PaperDialog } from '../projects/PaperDialog'
import { chapterTitle, type Chapter } from '../projects/store'
import styles from './Projects.module.css'

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'material', label: 'Materials' },
  { id: 'look', label: 'Looks' },
  { id: 'sketch', label: 'Sketches' },
  { id: 'samples', label: 'Samples' },
  { id: 'note', label: 'Notes' },
]

function usePhone() {
  const q = '(max-width: 720px)'
  const [phone, setPhone] = useState(() => window.matchMedia(q).matches)
  useEffect(() => {
    const m = window.matchMedia(q)
    const on = () => setPhone(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return phone
}

/** My Projects: a spiral-bound collection diary, one chapter per collection. */
export function Projects() {
  const { chapters, active, openChapter, updateChapter, deleteChapter, openSave, toast } = useProjects()
  const { sent } = useSaved()
  const { mode } = useMode()
  const brand = mode === 'brand'
  const phone = usePhone()
  const reduced = !!useReducedMotion()
  const panelId = useId()

  const [filter, setFilter] = useState<Filter>('all')
  const [editing, setEditing] = useState<string | null>(null)
  const [tidyKey, setTidyKey] = useState(0)
  const [deleting, setDeleting] = useState<Chapter | null>(null)

  // remembered as "last opened", for Compare's pick
  useEffect(() => {
    if (active) openChapter(active.id)
  }, [active?.id, openChapter]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setFilter('all')
    setEditing(null)
  }, [active?.id])

  const rows = useMemo(() => (active ? sampleRows(active, sent) : []), [active, sent])
  const counts = active
    ? {
        looks: active.items.filter((i) => i.type === 'look').length,
        materials: active.items.filter((i) => i.type === 'material').length,
        samples: rows.length,
      }
    : null

  return (
    <section className={styles.page} aria-labelledby="projects-title">
      <header className={styles.head}>
        <h1 id="projects-title" className={styles.title}>
          My Projects
        </h1>
        <p className={styles.script}>your diary of decisions</p>
      </header>

      {!active || !counts ? (
        <EmptyDiary onNew={() => openSave({ kind: 'new-chapter' })} />
      ) : (
        <>
          <ChapterTabs
            chapters={chapters}
            activeId={active.id}
            onOpen={openChapter}
            onNew={() => openSave({ kind: 'new-chapter' })}
            onDelete={setDeleting}
            panelId={panelId}
          />
          <div id={panelId} role="tabpanel" aria-label={chapterTitle(active)} className={styles.diary}>
            <DiaryCover chapter={active} counts={counts} onChange={(patch) => updateChapter(active.id, patch)} />
            <SpiralRings />
            <div className={styles.paper}>
              <div className={styles.toolbar}>
                <div className={styles.chips} role="group" aria-label="Show">
                  {FILTERS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      className={styles.chip}
                      aria-pressed={filter === f.id}
                      onClick={() => setFilter(f.id)}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <div className={styles.actions}>
                  <AddMenu chapter={active} brand={brand} onNote={setEditing} />
                  {!phone && (
                    <button type="button" className={styles.outline} onClick={() => setTidyKey((k) => k + 1)}>
                      tidy up
                    </button>
                  )}
                  <button type="button" className={styles.outline} onClick={() => toast({ text: 'sharing comes next' })}>
                    share chapter
                  </button>
                </div>
              </div>

              <Collage
                chapter={active}
                rows={rows}
                filter={filter}
                brand={brand}
                phone={phone}
                reduced={reduced}
                editing={editing}
                setEditing={setEditing}
                tidyKey={tidyKey}
              />
              {!phone && <p className={styles.hint}>drag anything to arrange your page</p>}
            </div>
          </div>
        </>
      )}

      {deleting && (
        <PaperDialog labelledBy="delete-title" onClose={() => setDeleting(null)} initialFocus="[data-cancel]">
          <h2 id="delete-title" className={styles.confirmTitle}>
            Delete {chapterTitle(deleting)} and everything in it?
          </h2>
          <p className={styles.confirmLine}>Sent sample requests stay in your sample bag.</p>
          <div className={styles.confirmButtons}>
            <button type="button" data-cancel className={styles.outline} onClick={() => setDeleting(null)}>
              cancel
            </button>
            <button
              type="button"
              className={styles.danger}
              onClick={() => {
                deleteChapter(deleting.id)
                setDeleting(null)
              }}
            >
              delete
            </button>
          </div>
        </PaperDialog>
      )}
    </section>
  )
}
