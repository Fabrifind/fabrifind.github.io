import { useEffect, useLayoutEffect, useRef } from 'react'
import { useAsk } from '../ask/AskContext'
import { AnswerActions, AnswerBody } from '../ask/AnswerBody'
import { EXAMPLE_FREE_TEXT_REPLY } from '../ask/example'
import type { Stage } from '../ask/api'
import { Wordmark } from '../components/Wordmark/Wordmark'
import { ChatComposer } from '../components/ChatComposer/ChatComposer'
import markSvg from '../assets/brand/fabrifind-mark.svg'
import styles from './AskFabrifind.module.css'

const STAGE_TEXT: Record<Stage, string> = {
  library: 'Checking the Fabrifind library…',
  curated: 'Reading curated research…',
  thinking: 'Putting an answer together…',
  web: 'Searching the web for more evidence…',
}

const GREETING =
  'Hello! Tell me what you’re designing, or ask about any fabric: its feel and drape, GSM, how it’s made, its environmental trade-offs, or where to buy it in India.'

const mask = { WebkitMaskImage: `url("${markSvg}")`, maskImage: `url("${markSvg}")` }

/** The swirl beside each Fabrifind message. */
const Avatar = () => <span className={styles.avatar} style={mask} aria-hidden="true" />

/**
 * The Ask Fabrifind side of /chat: the spinning swirl and "Ask Fabrifind" (large on a new
 * conversation, smaller once it has started), the conversation, quick replies, and the input.
 * Conversations live in AskProvider, so leaving and coming back keeps them.
 */
export function AskFabrifind() {
  const { messages, pending, busy, error, draft, setDraft, send, retry, dismissError, activeId, quickReplies } = useAsk()
  const input = useRef<HTMLTextAreaElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const started = messages.length > 0 || pending !== null || error !== null

  useEffect(() => {
    if (window.matchMedia('(pointer: fine)').matches) input.current?.focus({ preventScroll: true })
  }, [activeId])

  // a different conversation opens at its latest message
  useLayoutEffect(() => {
    const el = scroller.current
    if (el) el.scrollTop = el.scrollHeight
  }, [activeId])

  // new messages glide into view
  useLayoutEffect(() => {
    const el = scroller.current
    if (el && started) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }, [messages.length, pending?.text, pending?.stage, error, started])

  const submit = () => {
    if (!draft.trim() || busy) return
    send(draft)
  }

  /** the question each answer replies to, for saving it with the answer */
  const questionFor = (i: number) => (i > 0 && messages[i - 1].role === 'user' ? messages[i - 1].text : undefined)

  return (
    <section className={styles.page} aria-labelledby="ask-title">
      <div ref={scroller} className={styles.scroll}>
        <header className={`${styles.hero} ${started ? styles.heroSmall : ''}`}>
          <span className={styles.spin} style={mask} aria-hidden="true" />
          <h1 id="ask-title" className={styles.title} aria-label="Ask Fabrifind">
            <span className={styles.ask} aria-hidden="true">
              Ask
            </span>
            <Wordmark className={styles.word} />
          </h1>
        </header>

        <div className={styles.thread} role="log" aria-live="polite" aria-label="Conversation">
          <div className={`${styles.row} ${styles.bot}`}>
            <Avatar />
            <div className={styles.bubble}>
              <p>{GREETING}</p>
            </div>
          </div>

          {messages.map((m, i) =>
            m.role === 'user' ? (
              <div key={m.id} className={`${styles.row} ${styles.user}`}>
                <p className={styles.bubble}>{m.text}</p>
              </div>
            ) : (
              <div key={m.id} className={`${styles.row} ${styles.bot}`}>
                <Avatar />
                <div className={styles.botCol}>
                  <div className={styles.bubble}>
                    <AnswerBody msg={m} />
                  </div>
                  {m.text !== EXAMPLE_FREE_TEXT_REPLY && <AnswerActions msg={m} question={questionFor(i)} />}
                </div>
              </div>
            ),
          )}

          {(pending || error) && (
            <div className={`${styles.row} ${styles.user}`}>
              <p className={styles.bubble}>{pending?.text ?? error?.text}</p>
            </div>
          )}

          {pending && (
            <div className={`${styles.row} ${styles.bot}`}>
              <Avatar />
              <div className={`${styles.bubble} ${styles.loading}`} role="status">
                <span className={styles.dots} aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </span>
                {STAGE_TEXT[pending.stage]}
              </div>
            </div>
          )}

          {error && !pending && (
            <div className={`${styles.row} ${styles.bot}`}>
              <Avatar />
              <div className={styles.botCol}>
                <div className={styles.bubble} role="alert">
                  <p>{error.message}</p>
                </div>
                <div className={styles.actions}>
                  <button type="button" className={styles.action} onClick={retry}>
                    Try again
                  </button>
                  <button
                    type="button"
                    className={styles.action}
                    onClick={() => {
                      setDraft(error.text)
                      dismissError()
                      input.current?.focus()
                    }}
                  >
                    Edit question
                  </button>
                </div>
              </div>
            </div>
          )}

          {!busy && !error && quickReplies.length > 0 && (
            <ul className={styles.quick} aria-label="Suggested questions">
              {quickReplies.map((q) => (
                <li key={q}>
                  <button type="button" className={styles.reply} onClick={() => send(q)}>
                    {q}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <ChatComposer
        ref={input}
        id="ask-input"
        label="Ask Fabrifind a question"
        value={draft}
        onChange={setDraft}
        onSubmit={submit}
        placeholder="Message Fabrifind…"
        busy={busy}
        note="Every answer shows its sources · check samples with sellers before ordering"
        photo
      />
    </section>
  )
}
