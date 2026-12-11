import { useState } from 'react'
import type { Material } from '../../data/materials'
import { routeSteps } from '../../material/profile'
import { Expand } from '../Expand/Expand'
import styles from './StoryNote.module.css'

/** The origin, kept quiet: a folded note that unfolds into a route and a short paragraph. */
export function StoryNote({ material: m, defaultOpen = false }: { material: Material; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen)
  const steps = routeSteps(m)
  const process = m.lenses.sustainability?.process
  if (!steps.length && !process) return null

  return (
    <section className={`${styles.note} ${open ? styles.open : ''}`} aria-labelledby="story-title">
      <h2 className="visually-hidden" id="story-title">
        The story behind it
      </h2>
      <button
        type="button"
        className={styles.fold}
        aria-expanded={open}
        aria-controls="story-body"
        onClick={() => setOpen((o) => !o)}
      >
        <span className={styles.script}>unfold the story</span>
        <span className={styles.cue}>{open ? 'CLOSE ↑' : 'OPEN ↓'}</span>
      </button>
      <Expand open={open} id="story-body">
        <div className={styles.body}>
          {steps.length > 0 && (
            <ol className={styles.route} aria-label="Where it comes from">
              {steps.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
          )}
          {process && <p className={styles.text}>{process}.</p>}
        </div>
      </Expand>
    </section>
  )
}
