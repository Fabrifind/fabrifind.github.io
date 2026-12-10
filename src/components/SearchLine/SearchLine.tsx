import { forwardRef, useImperativeHandle, useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useIntro } from '../../intro/IntroProvider'
import { CameraIcon, CloseIcon, EnterIcon, SearchIcon } from '../icons/icons'
import { VisualSearchPopover } from '../VisualSearchPopover/VisualSearchPopover'
import { usePriorities } from '../../discover/PrioritiesContext'
import { useMode } from '../../mode/ModeContext'
import { discoverHref, keepPhoto } from '../../discover/url'
import styles from './SearchLine.module.css'

type Props = {
  value: string
  onChange: (v: string) => void
  image: string | null
  onImage: (src: string | null) => void
  labelledBy: string
}

export const SearchLine = forwardRef<HTMLTextAreaElement, Props>(function SearchLine(
  { value, onChange, image, onImage, labelledBy },
  inputRef,
) {
  const navigate = useNavigate()
  const { contentVisible, instant } = useIntro()
  const [popover, setPopover] = useState(false)
  const cameraRef = useRef<HTMLButtonElement>(null)
  const field = useRef<HTMLTextAreaElement>(null)
  useImperativeHandle(inputRef, () => field.current!, [])

  // the brief wraps onto more lines as it grows, never a scrollbar
  // when empty, size to the example text so it always reads in full
  useLayoutEffect(() => {
    const el = field.current
    if (!el) return
    const fit = () => {
      el.style.height = 'auto'
      if (!el.value) {
        el.value = el.placeholder
        el.style.height = `${el.scrollHeight}px`
        el.value = ''
      } else {
        el.style.height = `${el.scrollHeight}px`
      }
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [value])
  const { priorities, defaults } = usePriorities()
  const { mode, dismissNote } = useMode()

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const q = value.trim()
    if (image) await keepPhoto(image)
    if (!q && !image) return
    dismissNote()
    navigate(discoverHref({ q, photo: image ? '1' : undefined }, priorities, defaults, mode))
  }

  const t = (delay: number, duration: number) =>
    instant ? { duration: 0 } : { delay: contentVisible ? delay : 0, duration, ease: [0.65, 0, 0.35, 1] as const }

  return (
    <form role="search" className={styles.form} onSubmit={submit} aria-labelledby={labelledBy}>
      <motion.label
        htmlFor="make-search"
        className={styles.label}
        initial={false}
        animate={{ opacity: contentVisible ? 1 : 0 }}
        transition={t(0.12, 0.4)}
      >
        Describe your design
      </motion.label>
      <motion.div
        className={styles.line}
        initial={false}
        animate={{ opacity: contentVisible ? 1 : 0 }}
        transition={t(0.15, 0.4)}
      >
        <span className={styles.searchIcon} aria-hidden="true">
          <SearchIcon />
        </span>
        <textarea
          ref={field}
          id="make-search"
          className={styles.input}
          rows={1}
          enterKeyHint="search"
          autoComplete="off"
          placeholder="e.g. A lightweight summer dress with a soft drape, breathable feel and natural texture…"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            // Enter searches, as the one-line field did; Shift+Enter breaks the line
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault()
              e.currentTarget.form?.requestSubmit()
            }
          }}
        />
        <button
          type="submit"
          className={styles.enter}
          disabled={!value.trim() && !image}
          aria-label="Search for materials"
          title="Search (or press Enter)"
        >
          <EnterIcon />
        </button>
        <span className={styles.tipWrap}>
          <button
            ref={cameraRef}
            type="button"
            className={styles.camera}
            aria-label="Search with a photo: drop a photo or paste a link"
            aria-expanded={popover}
            aria-haspopup="dialog"
            onClick={() => setPopover((o) => !o)}
          >
            <CameraIcon />
          </button>
          <span className={styles.tip} role="tooltip">
            drop a photo or paste a link
          </span>
        </span>
      </motion.div>

      <span className={styles.underline} aria-hidden="true">
        <motion.span
          className={styles.dashed}
          initial={false}
          animate={{ scaleX: contentVisible ? 1 : 0 }}
          transition={t(0.15, 0.4)}
        />
        <span className={styles.solid} />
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

      <AnimatePresence>
        {image && (
          <motion.figure
            key={image}
            className={styles.polaroid}
            initial={{ opacity: 0, y: 8, rotate: -9 }}
            animate={{ opacity: 1, y: 0, rotate: -4 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          >
            <span className={styles.tape} aria-hidden="true" />
            <img src={image} alt="Your reference photo" onError={(e) => (e.currentTarget.style.visibility = 'hidden')} />
            <figcaption>matching comes next</figcaption>
            <button type="button" className={styles.remove} onClick={() => onImage(null)} aria-label="Remove photo">
              <CloseIcon size={12} />
            </button>
          </motion.figure>
        )}
      </AnimatePresence>
    </form>
  )
})
