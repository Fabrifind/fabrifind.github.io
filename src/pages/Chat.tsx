import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { byId, materials } from '../data/materials'
import { heroPhotoUrl } from '../fabric/texture'
import { useAsk, type Conversation } from '../ask/AskContext'
import { EXAMPLES } from '../ask/example'
import { addQuote } from '../messages/quotes'
import { useThreads, when, type Thread } from '../messages/threads'
import { CloseIcon, SearchIcon } from '../components/icons/icons'
import markSvg from '../assets/brand/fabrifind-mark.svg'
import { AskFabrifind } from './AskFabrifind'
import { Messages } from './Messages'
import styles from './Chat.module.css'

/** Material names as people write them: "hemp", "eri silk", "tencel". */
const NAMES = materials.flatMap((m) => {
  const clean = m.name.replace(/\(.*?\)|\/.*$/g, '').trim().toLowerCase()
  return [...new Set([clean, m.id.replace(/-/g, ' ')])].map((n) => ({ id: m.id, n }))
})

/** The first material a conversation mentions (title, then your questions, then the answers). */
export function firstMaterial(c: Conversation): string | null {
  const text = [c.title, ...c.messages.filter((m) => m.role === 'user').map((m) => m.text), ...c.messages.filter((m) => m.role === 'assistant').map((m) => m.text)]
    .join(' \n ')
    .toLowerCase()
  let best: { id: string; at: number; len: number } | null = null
  for (const { id, n } of NAMES) {
    const at = text.search(new RegExp(`\\b${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`))
    if (at >= 0 && (!best || at < best.at || (at === best.at && n.length > best.len))) best = { id, at, len: n.length }
  }
  return best?.id ?? null
}

const lastQuestion = (c: Conversation) => {
  const users = c.messages.filter((m) => m.role === 'user')
  if (users.length) return users[users.length - 1].text
  const ex = EXAMPLES.find((e) => e.id === c.exampleId)
  return ex?.turns[0].question ?? ''
}

/** A tiny polaroid of the material, or the swirl. */
function Thumb({ materialId }: { materialId: string | null }) {
  const [failed, setFailed] = useState(false)
  if (!materialId || failed)
    return (
      <span className={`${styles.thumb} ${styles.thumbMark}`} aria-hidden="true">
        <span className={styles.markShape} style={{ WebkitMaskImage: `url("${markSvg}")`, maskImage: `url("${markSvg}")` }} />
      </span>
    )
  return (
    <span className={styles.thumb} aria-hidden="true">
      <img src={heroPhotoUrl(materialId)} alt="" onError={() => setFailed(true)} draggable={false} />
    </span>
  )
}

const MarkIcon = ({ size }: { size: number }) => (
  <span
    className={styles.markShape}
    style={{ width: size, height: size, WebkitMaskImage: `url("${markSvg}")`, maskImage: `url("${markSvg}")` }}
    aria-hidden="true"
  />
)

/**
 * /chat: Ask Fabrifind and Messages in one chat layout. The sidebar lists your Ask
 * conversations and your threads with sellers and people; the main area shows the one
 * that's open. ?person=…, ?seller=… (and the ask-for-a-quote links, ?material=…&seller=…)
 * open that thread; ?tab=messages opens the most recent one.
 */
export function Chat() {
  const [params, setParams] = useSearchParams()
  const ask = useAsk()
  const [quotesVersion, setQuotesVersion] = useState(0)
  const [query, setQuery] = useState('')
  const [drawer, setDrawer] = useState(false)
  const drawerRef = useRef<HTMLElement>(null)
  const person = params.get('person')
  const seller = params.get('seller')

  // the whole screen under the header; the page itself doesn't scroll
  useLayoutEffect(() => {
    window.scrollTo(0, 0)
    const root = document.documentElement
    root.dataset.plain = 'on'
    root.dataset.chat = 'on'
    return () => {
      delete root.dataset.plain
      delete root.dataset.chat
    }
  }, [])

  // an "ask for a quote" link arrives as ?material=…&seller=…: record it, then keep just the seller
  useEffect(() => {
    const material = params.get('material')
    if (seller && material !== null) {
      addQuote(seller, byId(material) ? material : null)
      setQuotesVersion((v) => v + 1)
      setParams({ seller }, { replace: true })
    }
  }, [params, seller, setParams])

  const { threads, sendTo, markRead } = useThreads({ person, seller }, quotesVersion)

  // ?ask=…: a new conversation that starts with this question (search results, a material page)
  const askParam = params.get('ask')
  const asked = useRef<string | null>(null)
  useEffect(() => {
    // wait until we know whether the AI service is there (it decides who answers)
    const known = ask.status !== null || ask.statusError !== null
    if (!askParam || !known || ask.busy || asked.current === askParam) return
    asked.current = askParam
    ask.startWith(askParam)
    setParams({}, { replace: true })
  }, [askParam, ask, setParams])

  // ?tab=messages: the most recent thread
  useEffect(() => {
    if (params.get('tab') === 'messages' && threads[0]) {
      const t = threads[0]
      setParams(t.kind === 'person' ? { person: t.id } : { seller: t.id }, { replace: true })
    }
  }, [params, threads, setParams])

  const threadKey = person ? `p:${person}` : seller ? `s:${seller}` : null
  const thread = threads.find((t) => t.key === threadKey) ?? null

  useEffect(() => {
    if (thread?.unread) markRead(thread.key)
  }, [thread, markRead])

  // the drawer on phones: Escape closes it
  useEffect(() => {
    if (!drawer) return
    drawerRef.current?.querySelector<HTMLElement>('button, input')?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setDrawer(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [drawer])

  const q = query.trim().toLowerCase()
  const convs = useMemo(
    () => ask.conversations.filter((c) => !q || c.title.toLowerCase().includes(q) || lastQuestion(c).toLowerCase().includes(q)),
    [ask.conversations, q],
  )
  const shownThreads = useMemo(
    () => threads.filter((t) => !q || `${t.name} ${t.role}`.toLowerCase().includes(q) || t.last.toLowerCase().includes(q)),
    [threads, q],
  )

  const openConv = (c: Conversation) => {
    // an example not played yet plays its first question in its own conversation
    ask.openConversation(c.id)
    if (thread || params.toString()) setParams({})
    setDrawer(false)
  }
  const openThread = (t: Thread) => {
    setParams(t.kind === 'person' ? { person: t.id } : { seller: t.id })
    setDrawer(false)
  }
  const startNew = () => {
    ask.newConversation()
    if (params.toString()) setParams({})
    setDrawer(false)
  }

  return (
    <div className={styles.chat}>
      <aside
        ref={drawerRef}
        id="chat-sidebar"
        className={`${styles.side} ${drawer ? styles.sideOpen : ''}`}
        aria-label="Conversations"
      >
        <div className={styles.sideTop}>
          <button type="button" className={styles.newBtn} onClick={startNew}>
            <MarkIcon size={20} />
            New conversation
          </button>
          <button type="button" className={styles.closeDrawer} onClick={() => setDrawer(false)} aria-label="Close chats">
            <CloseIcon size={18} />
          </button>
        </div>

        <label className={styles.search}>
          <span className="visually-hidden">Search conversations</span>
          <SearchIcon size={15} />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search" autoComplete="off" />
        </label>

        <div className={styles.sideScroll}>
          <h2 className={styles.section}>conversations</h2>
          {convs.length === 0 ? (
            <p className={styles.none}>{q ? 'Nothing matches.' : 'Your questions will appear here.'}</p>
          ) : (
            <ul className={styles.items}>
              {convs.map((c) => {
                const on = !thread && c.id === ask.activeId
                return (
                  <li key={c.id}>
                    <button type="button" className={styles.item} aria-current={on ? 'true' : undefined} onClick={() => openConv(c)}>
                      <Thumb materialId={firstMaterial(c)} />
                      <span className={styles.itemText}>
                        <span className={styles.itemTitle}>{c.title}</span>
                        <span className={styles.itemLast}>{lastQuestion(c)}</span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}

          <h2 className={styles.section}>sellers and people</h2>
          {shownThreads.length === 0 ? (
            <p className={styles.none}>{q ? 'Nothing matches.' : 'No messages yet.'}</p>
          ) : (
            <ul className={styles.items}>
              {shownThreads.map((t) => (
                <li key={t.key}>
                  <button type="button" className={`${styles.item} ${styles.thread}`} aria-current={thread?.key === t.key ? 'true' : undefined} onClick={() => openThread(t)}>
                    <span className={styles.itemText}>
                      <span className={styles.itemRow}>
                        <span className={styles.itemTitle}>
                          {t.name} · {t.role}
                        </span>
                        <span className={styles.time}>{when(t.at)}</span>
                      </span>
                      <span className={styles.itemRow}>
                        <span className={styles.itemLast}>{t.last}</span>
                        {t.unread && thread?.key !== t.key && (
                          <span className={styles.dot}>
                            <span className="visually-hidden">unread</span>
                          </span>
                        )}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>
      {drawer && <div className={styles.scrim} onClick={() => setDrawer(false)} aria-hidden="true" />}

      <div className={styles.main}>
        <div className={styles.mobileBar}>
          <button type="button" className={styles.chatsBtn} onClick={() => setDrawer(true)} aria-expanded={drawer} aria-controls="chat-sidebar">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
              <path d="M8 6h12M8 12h12M8 18h12" />
              <circle cx="4" cy="6" r="0.6" fill="currentColor" />
              <circle cx="4" cy="12" r="0.6" fill="currentColor" />
              <circle cx="4" cy="18" r="0.6" fill="currentColor" />
            </svg>
            Chats
          </button>
        </div>
        {thread ? <Messages thread={thread} onSend={(text) => sendTo(thread.key, text)} /> : <AskFabrifind />}
      </div>
    </div>
  )
}
