import { useId, useRef, useState } from 'react'
import { useCommunity } from '../CommunityContext'
import { setMe, useMe } from '../me'
import { CIRCLES, POST_TYPES, type CircleId, type PostType } from '../seed'
import { downscale, isUrl } from '../util'
import { MaterialPicker } from './MaterialPicker'
import { MeFields, meDraftOk, useMeDraft } from './MeFields'
import { Modal } from './Modal'
import { UploadIcon } from '../../components/icons/icons'
import ui from './ui.module.css'
import styles from './Form.module.css'

const label = (url: string) => {
  try {
    const u = new URL(url)
    const path = u.pathname.replace(/\/$/, '')
    const tail = decodeURIComponent(path.split('/').pop() ?? '').replace(/[-_]+/g, ' ').replace(/\.\w+$/, '')
    return tail ? `${u.hostname.replace(/^www\./, '')} – ${tail.slice(0, 80)}` : u.hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

/** The paper card for a new post. New posts go to the top of the feed (saved in this browser). */
export function PostForm({
  circle,
  onClose,
  onPosted,
  initial,
}: {
  circle: CircleId
  onClose: () => void
  onPosted: (id: string, circle: CircleId) => void
  /** filled in already, e.g. a fabric described in Ask Fabrifind */
  initial?: { type?: PostType; title?: string; text?: string }
}) {
  const id = useId()
  const c = useCommunity()
  const me = useMe()
  const [meDraft, setMeDraft] = useMeDraft()
  const [form, setForm] = useState({
    circle: circle === 'all' ? 'materials' : circle,
    type: (initial?.type ?? 'story') as PostType,
    title: initial?.title ?? '',
    text: initial?.text ?? '',
    image: '' as string,
    materials: [] as string[],
    source: '',
  })
  const [tried, setTried] = useState(false)
  const [imgError, setImgError] = useState('')
  const file = useRef<HTMLInputElement>(null)

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }))

  // News needs a verified role or a source link; you're never verified here
  const needsSource = form.type === 'news'
  const errors = {
    title: !form.title.trim() ? 'Add a title' : '',
    text: !form.text.trim() ? 'Write a few lines' : '',
    source:
      form.source.trim() && !isUrl(form.source)
        ? 'Paste a full link starting with https://'
        : needsSource && !form.source.trim()
          ? 'News needs a source link'
          : '',
    me: !me && !meDraftOk(meDraft) ? 'me' : '',
  }
  const ok = !Object.values(errors).some(Boolean)

  const onFile = async (f: File | undefined) => {
    setImgError('')
    if (!f) return
    if (!f.type.startsWith('image/')) return setImgError('Choose an image file')
    try {
      set('image', await downscale(f))
    } catch {
      setImgError('Couldn’t read that image')
    }
  }

  const submit = () => {
    setTried(true)
    if (!ok) {
      // move to the first field that needs attention
      window.setTimeout(() => document.querySelector<HTMLElement>(`[data-form="${id}"] [aria-invalid="true"]`)?.focus(), 0)
      return
    }
    if (!me) setMe(meDraft)
    const url = form.source.trim()
    const post = c.addPost({
      circle: form.circle as Exclude<CircleId, 'all'>,
      type: form.type,
      title: form.title.trim(),
      text: form.text.trim(),
      image: form.image || undefined,
      imageAlt: form.image ? `Photo added to “${form.title.trim()}”` : undefined,
      materials: form.materials,
      source: url ? { url, label: label(url) } : undefined,
    })
    if (post) onPosted(post.id, post.circle)
  }

  return (
    <Modal labelledBy={`${id}-title`} onClose={onClose}>
      <form
        data-form={id}
        className={styles.form}
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <h2 id={`${id}-title`} className={styles.title}>
          New post
        </h2>

        {!me && <MeFields value={meDraft} onChange={setMeDraft} showErrors={tried} />}

        <div className={styles.row2}>
          <div>
            <label className={ui.label} htmlFor={`${id}-circle`}>
              Circle
            </label>
            <select id={`${id}-circle`} className={ui.field} value={form.circle} onChange={(e) => set('circle', e.target.value as typeof form.circle)}>
              {CIRCLES.filter((x) => x.id !== 'all').map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <span className={ui.label} id={`${id}-type`}>
            Type
          </span>
          <div className={styles.chips} role="radiogroup" aria-labelledby={`${id}-type`}>
            {POST_TYPES.map((t) => (
              <button key={t.id} type="button" role="radio" aria-checked={form.type === t.id} className={ui.chip} onClick={() => setForm((f) => ({ ...f, type: t.id, circle: t.id === 'news' ? 'news' : f.circle }))}>
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className={ui.label} htmlFor={`${id}-t`}>
            Title
          </label>
          <input
            id={`${id}-t`}
            className={ui.field}
            value={form.title}
            maxLength={140}
            aria-invalid={tried && !!errors.title}
            onChange={(e) => set('title', e.target.value)}
          />
          {tried && errors.title && <p className={ui.error}>{errors.title}</p>}
        </div>

        <div>
          <label className={ui.label} htmlFor={`${id}-x`}>
            Text
          </label>
          <textarea
            id={`${id}-x`}
            className={ui.field}
            rows={4}
            value={form.text}
            maxLength={4000}
            aria-invalid={tried && !!errors.text}
            onChange={(e) => set('text', e.target.value)}
          />
          {tried && errors.text && <p className={ui.error}>{errors.text}</p>}
        </div>

        <div>
          <span className={ui.label}>Image (optional)</span>
          {form.image ? (
            <div className={styles.imgRow}>
              <img src={form.image} alt="" className={styles.thumb} />
              <button type="button" className={ui.text} onClick={() => set('image', '')}>
                remove image
              </button>
            </div>
          ) : (
            <>
              <input ref={file} id={`${id}-img`} type="file" accept="image/*" className="visually-hidden" onChange={(e) => onFile(e.target.files?.[0])} />
              <button type="button" className={ui.line} onClick={() => file.current?.click()}>
                <UploadIcon size={15} /> add an image
              </button>
            </>
          )}
          {imgError && <p className={ui.error}>{imgError}</p>}
        </div>

        <MaterialPicker value={form.materials} onChange={(v) => set('materials', v)} />

        <div>
          <label className={ui.label} htmlFor={`${id}-s`}>
            Source link {needsSource ? '(required for news)' : '(optional)'}
          </label>
          <input
            id={`${id}-s`}
            className={ui.field}
            type="url"
            inputMode="url"
            placeholder="https://"
            value={form.source}
            aria-invalid={tried && !!errors.source}
            aria-describedby={`${id}-s-hint`}
            onChange={(e) => set('source', e.target.value)}
          />
          {tried && errors.source ? (
            <p className={ui.error}>{errors.source}</p>
          ) : (
            <p className={ui.hint} id={`${id}-s-hint`}>
              {needsSource ? 'News needs a verified role or a source link.' : 'Say where it came from: a study, an article, a label.'}
            </p>
          )}
        </div>

        <div className={styles.actions}>
          <button type="button" className={ui.line} onClick={onClose}>
            cancel
          </button>
          <button type="submit" className={ui.ink}>
            post
          </button>
        </div>
      </form>
    </Modal>
  )
}
