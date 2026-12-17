import { useEffect, useLayoutEffect, useRef, useState, type ReactElement } from 'react'
import { Link } from 'react-router-dom'
import type { Thread, ThreadMsg } from '../messages/threads'
import { SELLER_QUESTIONS } from '../messages/sellerReply'
import { ChatComposer } from '../components/ChatComposer/ChatComposer'
import { SellerTracking } from '../saved/TrackingCard'
import markSvg from '../assets/brand/fabrifind-mark.svg'
import styles from './Messages.module.css'

const time = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

const mask = { WebkitMaskImage: `url("${markSvg}")`, maskImage: `url("${markSvg}")` }

/** A reply from Fabrifind, answered from the seller's listing: its logo, a note saying so, and a link to the listing. */
function FromListing({ m }: { m: ThreadMsg }) {
  return (
    <div className={`${styles.row} ${styles.them} ${styles.fab}`}>
      <span className={styles.mark} style={mask} aria-hidden="true" />
      <div className={styles.fabCol}>
        <p className={styles.fabWho}>
          Fabrifind <span>· from the seller’s listing</span>
        </p>
        <p className={styles.bubble} title={time(m.at)}>
          {m.text}
        </p>
        {m.link &&
          (m.link.external ? (
            <a href={m.link.to} target="_blank" rel="noopener noreferrer" className={styles.fabLink}>
              {m.link.label} <span aria-hidden="true">↗</span>
            </a>
          ) : (
            <Link to={m.link.to} className={styles.fabLink}>
              {m.link.label} <span aria-hidden="true">→</span>
            </Link>
          ))}
      </div>
    </div>
  )
}

/**
 * A thread with a seller or a person, on /chat. Your messages sit right in burgundy.
 * Sellers haven't joined Fabrifind, so every message to a seller gets a reply from
 * Fabrifind, worked out from their listing, never written as the seller. Your tracked
 * samples from that seller show at the top. Seeded threads are marked as examples.
 * (Demo: nothing leaves this browser.)
 */
export function Messages({ thread, onSend }: { thread: Thread; onSend: (text: string) => void }) {
  const [draft, setDraft] = useState('')
  const scroller = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  const seller = thread.kind === 'seller'

  type Entry = { at: string; key: string; el: ReactElement; example?: boolean }
  const entries: Entry[] = [
    ...thread.messages.map((m) => ({
      at: m.at,
      key: m.id,
      example: m.example,
      el:
        m.from === 'me' ? (
          <div className={`${styles.row} ${styles.me}`}>
            <p className={styles.bubble} title={time(m.at)}>
              {m.text}
            </p>
          </div>
        ) : m.from === 'fabrifind' ? (
          <FromListing m={m} />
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
  const firstExample = entries.findIndex((e) => e.example)
  const lastExample = entries.map((e) => !!e.example).lastIndexOf(true)

  useEffect(() => {
    setDraft('')
    if (window.matchMedia('(pointer: fine)').matches) input.current?.focus({ preventScroll: true })
  }, [thread.key])

  useLayoutEffect(() => {
    const el = scroller.current
    if (el) el.scrollTop = el.scrollHeight
  }, [thread.key])
  useLayoutEffect(() => {
    const el = scroller.current
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }, [entries.length, thread.checking])

  const send = (text: string) => {
    if (!text.trim() || thread.checking) return
    onSend(text)
    setDraft('')
  }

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
        {seller && <SellerTracking seller={thread.id} />}
        <div className={styles.thread} role="log" aria-live="polite" aria-label={`Conversation with ${thread.name}`}>
          {entries.length === 0 && (
            <p className={styles.empty}>
              {seller
                ? `Ask about ${thread.name}’s fabric: price, smallest cut, GSM, care or delivery. Fabrifind answers from their listing.`
                : `Say hello to ${thread.name}.`}
            </p>
          )}
          {entries.map((e, i) => (
            <div key={e.key}>
              {i === firstExample && (
                <p className={styles.exampleTag}>
                  <span>Example conversation</span>
                </p>
              )}
              {e.el}
              {i === lastExample && lastExample < entries.length - 1 && <hr className={styles.exampleEnd} aria-hidden="true" />}
            </div>
          ))}
          {thread.checking && (
            <div className={`${styles.row} ${styles.them} ${styles.fab}`} role="status">
              <span className={styles.mark} style={mask} aria-hidden="true" />
              <p className={`${styles.bubble} ${styles.checking}`}>
                <span className={styles.dots} aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </span>
                Checking the listing…
              </p>
            </div>
          )}
        </div>
      </div>

      {seller && (
        <ul className={styles.ready} aria-label="Ready-made questions">
          {SELLER_QUESTIONS.map((q) => (
            <li key={q}>
              <button type="button" className={styles.readyBtn} disabled={thread.checking} onClick={() => send(q)}>
                {q}
              </button>
            </li>
          ))}
        </ul>
      )}

      <ChatComposer
        ref={input}
        id="message-input"
        label={`Message ${thread.name}`}
        value={draft}
        onChange={setDraft}
        onSubmit={() => send(draft)}
        placeholder={`Message ${thread.name}…`}
        note={seller ? 'Fabrifind answers from the seller’s listing · prototype: nothing is sent to the seller' : 'Prototype: messages stay in this browser'}
      />
    </section>
  )
}
