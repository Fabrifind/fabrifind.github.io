import { useEffect, useLayoutEffect, useRef, useState, type ReactElement } from 'react'
import { Link } from 'react-router-dom'
import type { Thread } from '../messages/threads'
import { ChatComposer } from '../components/ChatComposer/ChatComposer'
import styles from './Messages.module.css'

const time = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

/**
 * A thread with a seller or a person, on /chat. Their messages sit left in soft pink,
 * yours right in burgundy; quote and mentor requests show as small cards in between.
 * (Demo: nothing leaves this browser.)
 */
export function Messages({ thread, onSend }: { thread: Thread; onSend: (text: string) => void }) {
  const [draft, setDraft] = useState('')
  const scroller = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLTextAreaElement>(null)

  type Entry = { at: string; key: string; el: ReactElement }
  const entries: Entry[] = [
    ...thread.messages.map((m) => ({
      at: m.at,
      key: m.id,
      el:
        m.from === 'me' ? (
          <div className={`${styles.row} ${styles.me}`}>
            <p className={styles.bubble} title={time(m.at)}>
              {m.text}
            </p>
          </div>
        ) : (
          <div className={`${styles.row} ${styles.them}`}>
            <span className={styles.initial} aria-hidden="true">
              {thread.name.charAt(0)}
            </span>
            <p className={styles.bubble} title={time(m.at)}>
              {m.text}
            </p>
          </div>
        ),
    })),
    ...thread.requests.map((r) => ({
      at: r.at,
      key: r.id,
      el: (
        <div className={`${styles.row} ${styles.me}`}>
          <div className={styles.request}>
            <p className={styles.reqTitle}>{r.title}</p>
            {r.lines.map((l) => (
              <p key={l} className={styles.reqLine}>
                {l}
              </p>
            ))}
            {r.link && (
              <Link to={r.link.to} className={styles.reqLink}>
                {r.link.label}
              </Link>
            )}
          </div>
        </div>
      ),
    })),
  ].sort((a, b) => a.at.localeCompare(b.at))

  useEffect(() => {
    setDraft('')
    if (window.matchMedia('(pointer: fine)').matches) input.current?.focus({ preventScroll: true })
  }, [thread.key])

  useLayoutEffect(() => {
    const el = scroller.current
    if (el) el.scrollTop = el.scrollHeight
  }, [thread.key, entries.length])

  return (
    <section className={styles.page} aria-labelledby="thread-title">
      <header className={styles.bar}>
        <div className={styles.who}>
          <h1 id="thread-title" className={styles.name}>
            {thread.name}
          </h1>
          <p className={styles.note}>{thread.note}</p>
        </div>
        <Link to={thread.href} className={styles.view}>
          {thread.hrefLabel}
        </Link>
      </header>

      <div ref={scroller} className={styles.scroll}>
        <div className={styles.thread} role="log" aria-label={`Conversation with ${thread.name}`}>
          {entries.length === 0 && <p className={styles.empty}>Say hello to {thread.name}: ask about a fabric, a sample or a quote.</p>}
          {entries.map((e) => (
            <div key={e.key}>{e.el}</div>
          ))}
        </div>
      </div>

      <ChatComposer
        ref={input}
        id="message-input"
        label={`Message ${thread.name}`}
        value={draft}
        onChange={setDraft}
        onSubmit={() => {
          onSend(draft)
          setDraft('')
        }}
        placeholder={`Message ${thread.name}…`}
        note="Messages go to the seller or person directly."
      />
    </section>
  )
}
