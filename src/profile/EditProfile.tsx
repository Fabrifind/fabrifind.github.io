import { useId, useRef, useState, type FormEvent } from 'react'
import { BIO_MAX, setMe, viewOfRole, type Me } from '../community/me'
import { chooseView } from '../components/Header/ViewSwitch'
import { getTag } from '../welcome/tag'
import { CloseIcon, UploadIcon } from '../components/icons/icons'
import { Avatar, Dialog, photoFromFile } from './Parts'
import styles from './EditProfile.module.css'

type View = 'student' | 'brand'

/** "behance.net/dhvani" → "https://behance.net/dhvani"; null when it can't be a link. */
export function normaliseLink(raw: string): string | null {
  const t = raw.trim()
  if (!t) return ''
  const withScheme = /^https?:\/\//i.test(t) ? t : `https://${t}`
  try {
    const u = new URL(withScheme)
    return /\.[a-z]{2,}$/i.test(u.hostname) && !/\s/.test(t) ? u.toString().replace(/\/$/, '') : null
  } catch {
    return null
  }
}

/** Edit profile: a dialog on wide screens, the full screen on phones. */
export function EditProfile({ me, onClose, onSaved }: { me: Me; onClose: () => void; onSaved: () => void }) {
  const id = useId()
  const file = useRef<HTMLInputElement>(null)
  const [draft, setDraft] = useState({ ...me, view: viewOfRole(me.role) as View })
  const [errors, setErrors] = useState<{ name?: string; portfolio?: string; photo?: string }>({})
  const set = (patch: Partial<typeof draft>) => setDraft((d) => ({ ...d, ...patch }))

  const pickPhoto = async (f: File | undefined) => {
    if (!f) return
    try {
      set({ photo: await photoFromFile(f) })
      setErrors((e) => ({ ...e, photo: undefined }))
    } catch {
      setErrors((e) => ({ ...e, photo: 'That file isn’t a photo we can open. Try a JPG or PNG.' }))
    }
    if (file.current) file.current.value = ''
  }

  const save = (e: FormEvent) => {
    e.preventDefault()
    const link = normaliseLink(draft.portfolio)
    const next = {
      name: draft.name.trim() ? undefined : 'Please add your name.',
      portfolio: link === null ? 'That doesn’t look like a link. Try something like behance.net/yourname' : undefined,
    }
    setErrors((er) => ({ ...er, ...next }))
    if (next.name || next.portfolio) {
      document.getElementById(next.name ? `${id}-name` : `${id}-link`)?.focus()
      return
    }
    // a designer stays a designer; switching to "Brand or designer" from student makes you a brand
    const role = draft.view === 'student' ? 'student' : me.role === 'student' ? 'brand' : me.role
    setMe({
      name: draft.name,
      role,
      city: draft.city,
      org: draft.org,
      bio: draft.bio.slice(0, BIO_MAX),
      portfolio: link ?? '',
      photo: draft.photo,
    })
    // "Viewing as" in the header follows the role
    if (draft.view !== viewOfRole(me.role) || getTag().role !== draft.view) chooseView(draft.view)
    onSaved()
  }

  const left = BIO_MAX - draft.bio.length

  return (
    <Dialog labelledBy={`${id}-title`} onClose={onClose}>
      <form className={styles.form} onSubmit={save} noValidate>
        <div className={styles.top}>
          <h2 id={`${id}-title`} className={styles.title}>
            Edit profile
          </h2>
          <button type="button" className={styles.close} aria-label="Close" onClick={onClose}>
            <CloseIcon size={20} />
          </button>
        </div>

        <div className={styles.body}>
          <div className={styles.photoRow}>
            <Avatar me={draft} size={84} />
            <div className={styles.photoActions}>
              <span className={styles.label} id={`${id}-photo`}>
                Photo
              </span>
              <div className={styles.photoBtns}>
                <button type="button" className={styles.outline} onClick={() => file.current?.click()} aria-describedby={`${id}-photo`}>
                  <UploadIcon size={16} /> {draft.photo ? 'Change photo' : 'Upload photo'}
                </button>
                {draft.photo && (
                  <button type="button" className={styles.textBtn} onClick={() => set({ photo: '' })}>
                    Remove
                  </button>
                )}
              </div>
              <input
                ref={file}
                type="file"
                accept="image/*"
                className="visually-hidden"
                tabIndex={-1}
                aria-hidden="true"
                onChange={(e) => pickPhoto(e.target.files?.[0])}
              />
              {errors.photo && <p className={styles.error}>{errors.photo}</p>}
            </div>
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor={`${id}-name`}>
              Name
            </label>
            <input
              id={`${id}-name`}
              data-autofocus
              className={styles.input}
              value={draft.name}
              maxLength={60}
              autoComplete="name"
              aria-invalid={!!errors.name}
              aria-describedby={errors.name ? `${id}-name-err` : undefined}
              onChange={(e) => {
                set({ name: e.target.value })
                if (e.target.value.trim()) setErrors((er) => ({ ...er, name: undefined }))
              }}
            />
            {errors.name && (
              <p id={`${id}-name-err`} className={styles.error}>
                {errors.name}
              </p>
            )}
          </div>

          <fieldset className={styles.field}>
            <legend className={styles.label}>Role</legend>
            <div className={styles.segment}>
              {(
                [
                  ['student', 'Design student'],
                  ['brand', 'Brand or designer'],
                ] as const
              ).map(([v, label]) => (
                <label key={v} className={styles.segmentOpt}>
                  <input type="radio" name={`${id}-role`} checked={draft.view === v} onChange={() => set({ view: v })} />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className={styles.row2}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor={`${id}-org`}>
                {draft.view === 'student' ? 'College' : 'Brand name'}
              </label>
              <input id={`${id}-org`} className={styles.input} value={draft.org} maxLength={60} onChange={(e) => set({ org: e.target.value })} />
            </div>
            <div className={styles.field}>
              <label className={styles.label} htmlFor={`${id}-city`}>
                City
              </label>
              <input
                id={`${id}-city`}
                className={styles.input}
                value={draft.city}
                maxLength={40}
                autoComplete="address-level2"
                onChange={(e) => set({ city: e.target.value })}
              />
            </div>
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor={`${id}-bio`}>
              Bio
            </label>
            <textarea
              id={`${id}-bio`}
              className={styles.input}
              rows={3}
              value={draft.bio}
              maxLength={BIO_MAX}
              aria-describedby={`${id}-bio-count`}
              onChange={(e) => set({ bio: e.target.value })}
            />
            <p id={`${id}-bio-count`} className={`${styles.counter} ${left <= 10 ? styles.counterLow : ''}`} aria-live="polite">
              {draft.bio.length} / {BIO_MAX}
            </p>
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor={`${id}-link`}>
              Portfolio link <span className={styles.optional}>(optional)</span>
            </label>
            <input
              id={`${id}-link`}
              className={styles.input}
              type="url"
              inputMode="url"
              placeholder="behance.net/yourname"
              value={draft.portfolio}
              maxLength={200}
              aria-invalid={!!errors.portfolio}
              aria-describedby={errors.portfolio ? `${id}-link-err` : undefined}
              onChange={(e) => {
                set({ portfolio: e.target.value })
                if (errors.portfolio && normaliseLink(e.target.value) !== null) setErrors((er) => ({ ...er, portfolio: undefined }))
              }}
            />
            {errors.portfolio && (
              <p id={`${id}-link-err`} className={styles.error}>
                {errors.portfolio}
              </p>
            )}
          </div>
        </div>

        <div className={styles.actions}>
          <button type="button" className={styles.outline} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className={styles.solid}>
            Save changes
          </button>
        </div>
      </form>
    </Dialog>
  )
}
