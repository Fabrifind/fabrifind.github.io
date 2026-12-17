import { forwardRef, useImperativeHandle, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import { CameraIcon, CloseIcon, SearchIcon } from '../icons/icons'
import { VisualSearchPopover } from '../VisualSearchPopover/VisualSearchPopover'
import { usePriorities } from '../../discover/PrioritiesContext'
import { useMode } from '../../mode/ModeContext'
import { discoverHref, keepPhoto } from '../../discover/url'
import { VoiceButton } from '../VoiceInput/VoiceButton'
import { isDescription } from '../../ask/local/describe'
import styles from './SearchPill.module.css'

type Props = {
  value: string
  onChange: (v: string) => void
  image: string | null
  onImage: (src: string | null) => void
}

/** The landing's one rounded search pill. Same search as before: it opens Results. */
export const SearchPill = forwardRef<HTMLInputElement, Props>(function SearchPill({ value, onChange, image, onImage }, ref) {
  const navigate = useNavigate()
  const field = useRef<HTMLInputElement>(null)
  const cameraRef = useRef<HTMLButtonElement>(null)
  const [popover, setPopover] = useState(false)
  useImperativeHandle(ref, () => field.current!, [])
  const { priorities, defaults } = usePriorities()
  const { mode, dismissNote } = useMode()

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const q = value.trim()
    // never a pale button: with nothing to search, it takes you to the field
    if (!q && !image) {
      field.current?.focus()
      return
    }
    // a memory of a fabric ("I saw…", "I don't know the name") goes to Ask Fabrifind
    if (!image && isDescription(q)) {
      dismissNote()
      navigate(`/chat?ask=${encodeURIComponent(q)}`)
      return
    }
    if (image) await keepPhoto(image)
    dismissNote()
    navigate(discoverHref({ q, photo: image ? '1' : undefined }, priorities, defaults, mode))
  }

  return (
    <form role="search" className={styles.form} onSubmit={submit} aria-label="Find fabrics">
      <div className={styles.pill}>
        <span className={styles.searchIcon} aria-hidden="true">
          <SearchIcon size={18} />
        </span>
        <label htmlFor="make-search" className="visually-hidden">
          Describe your garment
        </label>
        <input
          ref={field}
          id="make-search"
          className={styles.input}
          type="text"
          enterKeyHint="search"
          autoComplete="off"
          placeholder="e.g. a breezy summer dress in a natural fibre"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        {image && (
          <span className={styles.photo}>
            <img src={image} alt="Your reference photo" />
            <button type="button" className={styles.removePhoto} onClick={() => onImage(null)} aria-label="Remove photo">
              <CloseIcon size={10} />
            </button>
          </span>
        )}
        <VoiceButton value={value} onChange={onChange} field={field} buttonClass={styles.camera} />
        <span className={styles.cameraWrap}>
          <button
            ref={cameraRef}
            type="button"
            className={styles.camera}
            aria-label="Search with a photo"
            aria-expanded={popover}
            aria-haspopup="dialog"
            onClick={() => setPopover((o) => !o)}
          >
            <CameraIcon size={18} />
          </button>
          <span className={styles.tip} aria-hidden="true">
            Search with a photo
          </span>
          <AnimatePresence>
            {popover && (
              <VisualSearchPopover
                onClose={() => {
                  setPopover(false)
                  cameraRef.current?.focus()
                }}
                onImage={(src) => {
                  onImage(src)
                  setPopover(false)
                }}
              />
            )}
          </AnimatePresence>
        </span>
        <button type="submit" className={styles.go}>
          Find fabrics <span aria-hidden="true">→</span>
        </button>
      </div>
    </form>
  )
})
