import { useId, useState } from 'react'
import { useMode } from '../../mode/ModeContext'
import { Modal } from './Modal'
import { SELF_ROLES, defaultRole, getMe, setMe, type Me } from '../me'
import { ROLE_BADGE, type Role } from '../seed'
import ui from './ui.module.css'
import styles from './Form.module.css'

export type MeDraft = { name: string; city: string; role: Role }

export const useMeDraft = () => {
  const { mode } = useMode()
  return useState<MeDraft>({ name: '', city: '', role: defaultRole(mode) })
}

export const meDraftOk = (d: MeDraft) => d.name.trim().length > 0 && d.city.trim().length > 0

/** Name, city and role, asked once; used on everything you post. */
export function MeFields({ value, onChange, showErrors }: { value: MeDraft; onChange: (d: MeDraft) => void; showErrors?: boolean }) {
  const id = useId()
  return (
    <fieldset className={styles.meBox}>
      <legend className={styles.meLegend}>First, who’s posting?</legend>
      <p className={ui.hint}>Shown with your posts and replies. Kept in this browser only.</p>
      <div className={styles.row2}>
        <div>
          <label className={ui.label} htmlFor={`${id}-name`}>
            Your name
          </label>
          <input
            id={`${id}-name`}
            className={ui.field}
            value={value.name}
            maxLength={40}
            autoComplete="nickname"
            aria-invalid={!!showErrors && !value.name.trim()}
            onChange={(e) => onChange({ ...value, name: e.target.value })}
          />
          {showErrors && !value.name.trim() && <p className={ui.error}>Add a name</p>}
        </div>
        <div>
          <label className={ui.label} htmlFor={`${id}-city`}>
            City
          </label>
          <input
            id={`${id}-city`}
            className={ui.field}
            value={value.city}
            maxLength={40}
            aria-invalid={!!showErrors && !value.city.trim()}
            onChange={(e) => onChange({ ...value, city: e.target.value })}
          />
          {showErrors && !value.city.trim() && <p className={ui.error}>Add a city</p>}
        </div>
      </div>
      <span className={ui.label} id={`${id}-role`}>
        You are a
      </span>
      <div className={styles.chips} role="radiogroup" aria-labelledby={`${id}-role`}>
        {SELF_ROLES.map((r) => (
          <button
            key={r}
            type="button"
            role="radio"
            aria-checked={value.role === r}
            className={ui.chip}
            onClick={() => onChange({ ...value, role: r })}
          >
            {ROLE_BADGE[r].toLowerCase()}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

/** The small card shown the first time you reply, connect or request without a name yet. */
export function MeCard({ onDone, onCancel }: { onDone: (me: Me) => void; onCancel: () => void }) {
  const [draft, setDraft] = useMeDraft()
  const [tried, setTried] = useState(false)
  return (
    <Modal labelledBy="me-title" onClose={onCancel}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          setTried(true)
          if (!meDraftOk(draft)) return
          setMe(draft)
          onDone(getMe()!)
        }}
      >
        <h2 id="me-title" className={styles.title}>
          Say hello
        </h2>
        <MeFields value={draft} onChange={setDraft} showErrors={tried} />
        <div className={styles.actions}>
          <button type="button" className={ui.line} onClick={onCancel}>
            cancel
          </button>
          <button type="submit" className={ui.ink}>
            continue
          </button>
        </div>
      </form>
    </Modal>
  )
}
