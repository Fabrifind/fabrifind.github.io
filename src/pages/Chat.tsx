import { useLayoutEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AskFabrifind } from './AskFabrifind'
import { Messages } from './Messages'
import styles from './Chat.module.css'

type Tab = 'ask' | 'messages'

/**
 * /chat: two tabs. "Ask Fabrifind" is the assistant, unchanged; "Messages" is for
 * people and sellers. ?person=…, ?seller=… (and the ask-for-a-quote links,
 * ?material=…&seller=…) open Messages.
 */
export function Chat() {
  const [params, setParams] = useSearchParams()
  const tab: Tab = params.has('person') || params.has('seller') || params.get('tab') === 'messages' ? 'messages' : 'ask'

  // plain warm cream behind both tabs, no dot grid
  useLayoutEffect(() => {
    window.scrollTo(0, 0)
    document.documentElement.dataset.plain = 'on'
    return () => {
      delete document.documentElement.dataset.plain
    }
  }, [])

  const go = (t: Tab) => setParams(t === 'messages' ? { tab: 'messages' } : {})

  return (
    <div className={styles.chat}>
      <div className={styles.tabs} role="tablist" aria-label="Chat">
        {(
          [
            ['ask', 'Ask Fabrifind'],
            ['messages', 'Messages'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`chat-tab-${id}`}
            aria-selected={tab === id}
            aria-controls="chat-panel"
            tabIndex={tab === id ? 0 : -1}
            className={styles.tab}
            onClick={() => go(id)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                e.preventDefault()
                const other: Tab = id === 'ask' ? 'messages' : 'ask'
                go(other)
                window.setTimeout(() => document.getElementById(`chat-tab-${other}`)?.focus(), 0)
              }
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <div id="chat-panel" role="tabpanel" aria-labelledby={`chat-tab-${tab}`}>
        {tab === 'messages' ? <Messages /> : <AskFabrifind />}
      </div>
    </div>
  )
}
