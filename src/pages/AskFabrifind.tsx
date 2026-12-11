import { useEffect, useLayoutEffect, useRef, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useReveal } from '../intro/reveal'
import { useAsk } from '../ask/AskContext'
import { AnswerBody } from '../ask/AnswerBody'
import type { Stage } from '../ask/api'
import { EnterIcon } from '../components/icons/icons'
import styles from './AskFabrifind.module.css'

const SUGGESTIONS = [
  'Compare hemp and cotton for a relaxed summer shirt',
  'Is Tencel actually more sustainable than viscose?',
  'What GSM linen works for tailored trousers?',
  'Where can I source eri silk in India in small quantities?',
]

const STAGE_TEXT: Record<Stage, string> = {
  library: 'Checking the Fabrifind library…',
  curated: 'Reading curated research…',
  thinking: 'Putting an answer together…',
  web: 'Searching the web for more evidence…',
}

/**
 * /chat: Ask Fabrifind, reached from the envelope in the top bar. The conversation
 * lives in AskProvider (and on the server), so leaving and coming back keeps it.
 */
export function AskFabrifind() {
  const reveal = useReveal()
  const navigate = useNavigate()
  const {
    status,
    statusError,
    messages,
    pending,
    error,
    draft,
    setDraft,
    send,
    retry,
    dismissError,
    newConversation,
    exampleMode,
    nextExample,
    exampleChoices,
    startExample,
  } = useAsk()
  const input = useRef<HTMLTextAreaElement>(null)
  const end = useRef<HTMLDivElement>(null)
  const started = messages.length > 0 || pending !== null || error !== null

  // the plain cream page (no dot grid) is set by pages/Chat.tsx for both tabs

  // ("Ask for a quote" links, ?material=…&seller=…, now open the Messages tab instead: see pages/Chat.tsx)
  useEffect(() => {
    input.current?.focus({ preventScroll: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useLayoutEffect(() => {
    if (started) end.current?.scrollIntoView({ block: 'end', behavior: 'smooth' })
  }, [messages.length, pending?.text, error, started])

  useLayoutEffect(() => {
    const el = input.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`
  }, [draft])

  const offline = statusError ?? (status && !status.configured ? { code: 'not_configured', message: '' } : null)

  const submit = () => {
    if (!draft.trim() || pending) return
    send(draft)
    input.current?.focus()
  }
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      submit()
    }
  }
  const back = () => {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0
    if (idx > 0) navigate(-1)
    else navigate('/')
  }

  return (
    <section className={styles.page} aria-labelledby="ask-title">
      <motion.div className={styles.top} {...reveal(0, { y: 6 })}>
        <button type="button" className={styles.textBtn} onClick={back}>
          ← back
        </button>
        {started && (
          <button type="button" className={styles.textBtn} onClick={newConversation}>
            + new conversation
          </button>
        )}
      </motion.div>

      <motion.header className={`${styles.head} ${started ? styles.headSmall : ''}`} {...reveal(0.05, { y: 10 })}>
        <h1 id="ask-title" className={styles.title}>
          Ask <em>Fabrifind</em>
        </h1>
        {!started && (
          <p className={styles.lede}>
            A material knowledge companion for designers. Answers draw on the Fabrifind library first, then curated
            research, then live web research when needed, and every source is shown.
          </p>
        )}
      </motion.header>

      {exampleMode && (
        <div className={styles.notice} role="status">
          <strong>Example conversation.</strong> Ask Fabrifind isn’t connected to its AI service yet, so this shows a
          prepared conversation. Every answer was written in advance from the Fabrifind library and the sources it cites.
          Follow the suggested questions to see how it works.
        </div>
      )}

      {offline && !exampleMode && (
        <div className={styles.notice} role="status">
          {offline.code === 'not_configured' ? (
            <>
              <strong>Ask Fabrifind isn’t connected to its AI service yet.</strong> Add <code>ANTHROPIC_API_KEY</code> to
              the <code>.env</code> file next to <code>package.json</code>, then restart the server.
            </>
          ) : (
            <>{offline.message}</>
          )}
        </div>
      )}

      <div className={styles.thread} role="log" aria-live="polite" aria-label="Conversation">
        {!started && (
          <motion.div className={`${styles.msg} ${styles.bot}`} {...reveal(0.1, { y: 10 })}>
            <span className={styles.who}>Fabrifind</span>
            <div className={styles.card}>
              <p>
                Hello! Tell me what you’re designing, or ask about any fabric: its feel and drape, GSM, how it’s
                made, its environmental trade-offs, or where to buy it in India.
              </p>
            </div>
          </motion.div>
        )}

        {messages.map((m) =>
          m.role === 'user' ? (
            <div key={m.id} className={`${styles.msg} ${styles.user}`}>
              <span className={styles.who}>You</span>
              <p className={styles.bubble}>{m.text}</p>
            </div>
          ) : (
            <div key={m.id} className={`${styles.msg} ${styles.bot}`}>
              <span className={styles.who}>
                Fabrifind{m.example && <span className={styles.exampleTag}>example</span>}
              </span>
              <div className={styles.card}>
                <AnswerBody msg={m} />
              </div>
            </div>
          ),
        )}

        {(pending || error) && (
          <div className={`${styles.msg} ${styles.user}`}>
            <span className={styles.who}>You</span>
            <p className={styles.bubble}>{pending?.text ?? error?.text}</p>
          </div>
        )}

        {pending && (
          <div className={`${styles.msg} ${styles.bot}`}>
            <span className={styles.who}>Fabrifind</span>
            <div className={`${styles.card} ${styles.loading}`}>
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
          <div className={`${styles.msg} ${styles.bot}`}>
            <span className={styles.who}>Fabrifind</span>
            <div className={`${styles.card} ${styles.errorCard}`} role="alert">
              <p>{error.message}</p>
              <div className={styles.errorActions}>
                <button type="button" className={styles.textBtn} onClick={retry}>
                  try again
                </button>
                <button
                  type="button"
                  className={styles.textBtn}
                  onClick={() => {
                    setDraft(error.text)
                    dismissError()
                    input.current?.focus()
                  }}
                >
                  edit question
                </button>
              </div>
            </div>
          </div>
        )}

        {exampleMode && !pending && (
          <div className={styles.next}>
            {nextExample && (
              <>
                <span className={styles.nextLabel}>Next question</span>
                <button type="button" className={styles.suggestion} onClick={() => send(nextExample)}>
                  {nextExample}
                </button>
              </>
            )}
            {exampleChoices.length > 0 && (
              <>
                <span className={styles.nextLabel}>
                  {started ? 'That’s the end of this example. Try another' : 'Choose an example'}
                </span>
                {exampleChoices.map((c) => (
                  <button key={c.id} type="button" className={styles.suggestion} onClick={() => startExample(c.id)}>
                    <span className={styles.exampleTitle}>{c.title}</span>
                    {c.question}
                  </button>
                ))}
              </>
            )}
            {started && !nextExample && (
              <button type="button" className={styles.textBtn} onClick={newConversation}>
                back to the start
              </button>
            )}
          </div>
        )}

        {!started && !exampleMode && (
          <motion.ul className={styles.suggestions} aria-label="Suggested questions" {...reveal(0.14, { y: 10 })}>
            {SUGGESTIONS.map((q) => (
              <li key={q}>
                <button type="button" className={styles.suggestion} onClick={() => send(q)}>
                  {q}
                </button>
              </li>
            ))}
          </motion.ul>
        )}
        <div ref={end} className={styles.end} />
      </div>

      <motion.div className={styles.dock} {...reveal(0.18, { y: 10 })}>
        <form
          className={styles.composer}
          data-corner-control /* the About corner tag steps up above it */
          onSubmit={(e) => {
            e.preventDefault()
            submit()
          }}
        >
          <label htmlFor="ask-input" className={styles.srOnly}>
            Ask Fabrifind a question
          </label>
          <textarea
            id="ask-input"
            ref={input}
            rows={1}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={onKey}
            placeholder="Ask about any material..."
            className={styles.input}
            maxLength={2000}
          />
          <button type="submit" className={styles.send} disabled={!draft.trim() || !!pending} aria-label="Send">
            <EnterIcon />
          </button>
        </form>
        <p className={styles.fine}>Enter to send · Shift + Enter for a new line · check samples with sellers before ordering</p>
      </motion.div>
    </section>
  )
}
