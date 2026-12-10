import { useMemo, useRef, useState, type FormEvent } from 'react'
import {
  exampleNotes,
  GOOD_TAGS,
  ISSUE_TAGS,
  readNotes,
  ROLES,
  writeNotes,
  type Role,
  type StudioNote,
  type UseAgain,
} from '../../material/notes'
import { Expand } from '../Expand/Expand'
import styles from './StudioNotes.module.css'

const FILTERS: { label: string; role: Role | null }[] = [
  { label: 'All', role: null },
  { label: 'Students', role: 'Student' },
  { label: 'Designers', role: 'Designer' },
  { label: 'Brands', role: 'Brand owner' },
]

const USE_AGAIN: { value: UseAgain; label: string }[] = [
  { value: 'yes', label: 'yes' },
  { value: 'no', label: 'no' },
  { value: 'unsure', label: 'not sure' },
]

/** "From the studio": what people made with it, as photo-free comment cards. */
export function StudioNotes({ materialId }: { materialId: string }) {
  const [own, setOwn] = useState<StudioNote[]>(() => readNotes(materialId))
  const [filter, setFilter] = useState<Role | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const addBtn = useRef<HTMLButtonElement>(null)

  const all = useMemo(() => [...own, ...exampleNotes(materialId)], [own, materialId])
  const shown = filter ? all.filter((n) => n.role === filter) : all

  const again = all.filter((n) => n.useAgain === 'yes').length
  const topIssue = useMemo(() => {
    const counts = new Map<string, number>()
    all.forEach((n) => n.issues.forEach((t) => counts.set(t, (counts.get(t) ?? 0) + 1)))
    // most mentions wins; ties go to the one mentioned first
    return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
  }, [all])

  const add = (note: StudioNote) => {
    const next = [note, ...own]
    setOwn(next)
    writeNotes(materialId, next)
    setFormOpen(false)
    setFilter(null)
    addBtn.current?.focus()
  }

  return (
    <section className={styles.studio} aria-labelledby="studio-title">
      <header className={styles.head}>
        <h2 id="studio-title" className={styles.title}>
          From the studio
        </h2>
        <p className={styles.sub}>what people made with it, and how it turned out</p>
      </header>

      <p className={styles.summary}>
        <span>
          {all.length} {all.length === 1 ? 'note' : 'notes'}
        </span>
        <span>
          {again} of {all.length} would use again
        </span>
        {topIssue && (
          <span>
            most mentioned: <span className={`${styles.tag} ${styles.issue}`}>{topIssue}</span>
          </span>
        )}
      </p>

      <div className={styles.bar}>
        <div className={styles.filters} role="group" aria-label="Show notes from">
          {FILTERS.map((f) => (
            <button
              key={f.label}
              type="button"
              className={styles.chip}
              aria-pressed={filter === f.role}
              onClick={() => setFilter(f.role)}
            >
              {f.label}
            </button>
          ))}
        </div>
        <button
          ref={addBtn}
          type="button"
          className={styles.add}
          aria-expanded={formOpen}
          aria-controls="note-form"
          onClick={() => setFormOpen((o) => !o)}
        >
          {formOpen ? 'close the form' : '+ add your note'}
        </button>
      </div>

      <Expand open={formOpen} id="note-form">
        <NoteForm onSave={add} onCancel={() => setFormOpen(false)} />
      </Expand>

      {shown.length ? (
        <ul className={styles.list}>
          {shown.map((n) => (
            <li key={n.id}>
              <NoteCard note={n} />
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.empty}>No notes from {FILTERS.find((f) => f.role === filter)?.label.toLowerCase()} yet.</p>
      )}
      <p className={styles.disclaimer}>
        Example notes to show the layout. Real notes will come from people using the site.
      </p>
    </section>
  )
}

function NoteCard({ note: n }: { note: StudioNote }) {
  return (
    <article className={styles.card}>
      <span className={styles.avatar} aria-hidden="true">
        {n.role.charAt(0)}
      </span>
      <div className={styles.cardBody}>
        <header className={styles.cardHead}>
          <h3 className={styles.made}>{n.made}</h3>
          <p className={styles.role}>
            {n.role}
            <span className={styles.kind}>{n.example ? 'example' : 'your note'}</span>
          </p>
        </header>
        <p className={styles.text}>{n.text}</p>
        <ul className={styles.tags} aria-label="Verdict">
          {n.good.map((t) => (
            <li key={t} className={styles.tag}>
              {t}
            </li>
          ))}
          {n.useAgain === 'yes' && <li className={styles.tag}>would use again</li>}
          {n.issues.map((t) => (
            <li key={t} className={`${styles.tag} ${styles.issue}`}>
              {t}
            </li>
          ))}
          {n.useAgain === 'no' && <li className={`${styles.tag} ${styles.issue}`}>wouldn't use again</li>}
        </ul>
      </div>
    </article>
  )
}

function NoteForm({ onSave, onCancel }: { onSave: (n: StudioNote) => void; onCancel: () => void }) {
  const [made, setMade] = useState('')
  const [role, setRole] = useState<Role>('Student')
  const [text, setText] = useState('')
  const [good, setGood] = useState<string[]>([])
  const [issues, setIssues] = useState<string[]>([])
  const [useAgain, setUseAgain] = useState<UseAgain>('unsure')

  const toggle = (list: string[], set: (v: string[]) => void, t: string) =>
    set(list.includes(t) ? list.filter((x) => x !== t) : [...list, t])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!made.trim() || !text.trim()) return
    onSave({
      id: `note-${Date.now()}`,
      made: made.trim(),
      role,
      text: text.trim(),
      good,
      issues,
      useAgain,
    })
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      <label className={styles.field}>
        <span className={styles.fieldLabel}>what you made</span>
        <input value={made} onChange={(e) => setMade(e.target.value)} placeholder="e.g. Bias-cut slip dress" required maxLength={80} />
      </label>

      <fieldset className={styles.field}>
        <legend className={styles.fieldLabel}>your role</legend>
        <div className={styles.choices}>
          {ROLES.map((r) => (
            <label key={r} className={styles.choice}>
              <input type="radio" name="role" value={r} checked={role === r} onChange={() => setRole(r)} />
              <span>{r}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <label className={styles.field}>
        <span className={styles.fieldLabel}>your note</span>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="How did it sew, wash and wear?"
          rows={3}
          required
          maxLength={400}
        />
      </label>

      <fieldset className={styles.field}>
        <legend className={styles.fieldLabel}>what went well</legend>
        <div className={styles.choices}>
          {GOOD_TAGS.map((t) => (
            <button
              key={t}
              type="button"
              className={styles.tagChip}
              aria-pressed={good.includes(t)}
              onClick={() => toggle(good, setGood, t)}
            >
              {t}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className={styles.field}>
        <legend className={styles.fieldLabel}>any issues</legend>
        <div className={styles.choices}>
          {ISSUE_TAGS.map((t) => (
            <button
              key={t}
              type="button"
              className={`${styles.tagChip} ${styles.issueChip}`}
              aria-pressed={issues.includes(t)}
              onClick={() => toggle(issues, setIssues, t)}
            >
              {t}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className={styles.field}>
        <legend className={styles.fieldLabel}>would you use it again?</legend>
        <div className={styles.choices}>
          {USE_AGAIN.map((u) => (
            <label key={u.value} className={styles.choice}>
              <input
                type="radio"
                name="use-again"
                value={u.value}
                checked={useAgain === u.value}
                onChange={() => setUseAgain(u.value)}
              />
              <span>{u.label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className={styles.formActions}>
        <button type="submit" className={styles.save}>
          save note
        </button>
        <button type="button" className={styles.cancel} onClick={onCancel}>
          cancel
        </button>
        <p className={styles.local}>kept in this browser for now</p>
      </div>
    </form>
  )
}
