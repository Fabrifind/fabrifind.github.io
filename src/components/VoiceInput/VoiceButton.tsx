import { useId } from 'react'
import { MicIcon } from '../icons/icons'
import { PRIVACY_NOTE, useVoiceInput } from './useVoiceInput'
import styles from './VoiceButton.module.css'

type Props = {
  value: string
  onChange: (v: string) => void
  field: React.RefObject<HTMLInputElement | HTMLTextAreaElement | null>
  /** the look of the button beside it: the landing's camera, or the chat's "+" */
  buttonClass: string
  size?: number
  /** where the note and messages open: under the mic (landing) or above it (chat input) */
  placement?: 'below' | 'above'
}

/**
 * The mic beside a search or chat field (one component for both). Click to speak,
 * click again (or about two seconds of quiet) to stop, Escape to cancel. The words
 * stay in the field to be checked: nothing is searched or sent by itself.
 * Hidden where the browser can't turn speech into text.
 */
export function VoiceButton({ value, onChange, field, buttonClass, size = 18, placement = 'below' }: Props) {
  const v = useVoiceInput({ value, onChange, field })
  const noteId = useId()
  if (!v.supported) return null
  const listening = v.state === 'listening'

  return (
    <span className={styles.wrap} data-state={v.state} data-placement={placement}>
      <button
        type="button"
        className={`${buttonClass} ${styles.mic}`}
        aria-label={listening ? 'Stop listening' : 'Speak instead of typing'}
        aria-pressed={listening}
        aria-describedby={v.asking ? noteId : undefined}
        onClick={v.toggle}
      >
        {listening && <span className={styles.pulse} aria-hidden="true" />}
        <MicIcon size={size} />
      </button>
      {!listening && !v.asking && !v.message && (
        <span className={styles.tip} aria-hidden="true">
          Speak instead of typing
        </span>
      )}

      {/* one line under the mic says what's happening; screen readers hear it too */}
      <span className="visually-hidden" role="status">
        {listening ? 'Listening. Press Escape to cancel.' : v.state === 'finished' ? 'Done. Check the words before you send.' : ''}
      </span>
      {listening && (
        <span className={styles.label} aria-hidden="true">
          <span className={styles.dot} />
          Listening
        </span>
      )}

      {v.asking && (
        <span className={styles.note} id={noteId} role="dialog" aria-label="Before you speak">
          <span>{PRIVACY_NOTE}</span>
          <span className={styles.noteActions}>
            <button type="button" className={styles.noteGo} onClick={v.accept}>
              Turn on mic
            </button>
            <button type="button" className={styles.noteNo} onClick={v.dismissNote}>
              Not now
            </button>
          </span>
        </span>
      )}
      {v.message && (
        <span className={styles.note} role="alert">
          {v.message}
        </span>
      )}
    </span>
  )
}
