import { forwardRef, useImperativeHandle, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import { VisualSearchPopover } from '../VisualSearchPopover/VisualSearchPopover'
import { usePriorities } from '../../discover/PrioritiesContext'
import { useMode } from '../../mode/ModeContext'
import { discoverHref, keepPhoto } from '../../discover/url'
import { VoiceButton } from '../VoiceInput/VoiceButton'
import styles from './ChatComposer.module.css'

type Props = {
  id: string
  label: string
  value: string
  onChange: (v: string) => void
  onSubmit: () => void
  placeholder: string
  /** can't send right now (an answer is on its way) */
  busy?: boolean
  /** the small line under the box */
  note: string
  /** the round "+" for searching with a photo */
  photo?: boolean
  /** a mic beside the send button, for speaking instead of typing */
  voice?: boolean
}

/**
 * The chat input at the bottom of /chat: "+" (search with a photo), a textarea that
 * grows to about five lines, and a round send button. Enter sends; Shift+Enter is a new line.
 */
export const ChatComposer = forwardRef<HTMLTextAreaElement, Props>(function ChatComposer(
  { id, label, value, onChange, onSubmit, placeholder, busy, note, photo, voice },
  ref,
) {
  const input = useRef<HTMLTextAreaElement>(null)
  useImperativeHandle(ref, () => input.current!, [])
  const [popover, setPopover] = useState(false)
  const navigate = useNavigate()
  const { priorities, defaults } = usePriorities()
  const { mode } = useMode()

  useLayoutEffect(() => {
    const el = input.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 5 * 24 + 4)}px`
  }, [value])

  const submit = () => {
    if (!value.trim() || busy) return
    onSubmit()
    input.current?.focus()
  }
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      submit()
    }
  }

  return (
    <div className={styles.dock}>
      <form
        className={styles.box}
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        {photo && (
          <div className={styles.plusWrap}>
            <button
              type="button"
              className={styles.plus}
              aria-label="Search with a photo"
              aria-haspopup="dialog"
              aria-expanded={popover}
              onClick={() => setPopover((v) => !v)}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
            </button>
            <AnimatePresence>
              {popover && (
                <VisualSearchPopover
                  onClose={() => setPopover(false)}
                  onImage={async (src) => {
                    setPopover(false)
                    await keepPhoto(src)
                    navigate(discoverHref({ photo: '1' }, priorities, defaults, mode))
                  }}
                />
              )}
            </AnimatePresence>
          </div>
        )}
        <label htmlFor={id} className="visually-hidden">
          {label}
        </label>
        <textarea
          id={id}
          ref={input}
          rows={1}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKey}
          placeholder={placeholder}
          className={styles.input}
          maxLength={2000}
        />
        {voice && <VoiceButton value={value} onChange={onChange} field={input} buttonClass={styles.plus} placement="above" />}
        <button type="submit" className={styles.send} disabled={!value.trim() || busy} aria-label="Send">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 19V5M6 11l6-6 6 6" />
          </svg>
        </button>
      </form>
      <p className={styles.note}>{note}</p>
    </div>
  )
})
