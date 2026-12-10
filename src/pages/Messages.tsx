import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { byId, materials } from '../data/materials'
import { useCommunity, type MentorRequest } from '../community/CommunityContext'
import { FORMATS, personById } from '../community/seed'
import { Avatar } from '../community/components/Bits'
import { addQuote, readQuotes, type QuoteRequest } from '../messages/quotes'
import styles from './Messages.module.css'

type Convo = { key: string; kind: 'person' | 'seller'; id: string; name: string; sub: string; tint: 'rose' | 'sage' }

const sellerWhere = (name: string) => {
  for (const m of materials) {
    const s = m.sourcing.find((x) => x.seller === name)
    if (s) return s.where
  }
  return ''
}

const personConvo = (id: string): Convo | null => {
  const p = personById(id)
  return p ? { key: `p:${id}`, kind: 'person', id, name: p.name, sub: `${p.title} · ${p.city}`, tint: p.tint } : null
}
const sellerConvo = (name: string): Convo => {
  const where = sellerWhere(name)
  return { key: `s:${name}`, kind: 'seller', id: name, name, sub: where ? `Seller · ${where}` : 'Seller', tint: 'sage' }
}

const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })

/**
 * Messages: people and sellers. Messaging itself is coming next; for now each
 * conversation shows who it's with and any mentor or quote requests you've sent.
 */
export function Messages() {
  const c = useCommunity()
  const [params, setParams] = useSearchParams()
  const [quotes, setQuotes] = useState<QuoteRequest[]>(readQuotes)

  // an "ask for a quote" link arrives as ?material=…&seller=…: record it, then keep just the seller
  useEffect(() => {
    const seller = params.get('seller')
    const material = params.get('material')
    if (seller && material !== null) {
      setQuotes(addQuote(seller, byId(material) ? material : null))
      setParams({ seller }, { replace: true })
    }
  }, [params, setParams])

  const convos = useMemo(() => {
    const list: Convo[] = []
    const seen = new Set<string>()
    const push = (cv: Convo | null) => {
      if (cv && !seen.has(cv.key)) {
        seen.add(cv.key)
        list.push(cv)
      }
    }
    const person = params.get('person')
    const seller = params.get('seller')
    if (person) push(personConvo(person))
    if (seller) push(sellerConvo(seller))
    c.requests.forEach((r) => push(personConvo(r.mentorId)))
    quotes.forEach((q) => push(sellerConvo(q.seller)))
    return list
  }, [params, c.requests, quotes])

  const activeKey = params.get('person') ? `p:${params.get('person')}` : params.get('seller') ? `s:${params.get('seller')}` : convos[0]?.key
  const active = convos.find((x) => x.key === activeKey) ?? null

  const mentorReqs: MentorRequest[] = active?.kind === 'person' ? c.requests.filter((r) => r.mentorId === active.id) : []
  const quoteReqs: QuoteRequest[] = active?.kind === 'seller' ? quotes.filter((q) => q.seller === active.id) : []

  const open = (cv: Convo) => setParams(cv.kind === 'person' ? { person: cv.id } : { seller: cv.id })

  return (
    <section className={styles.page} aria-labelledby="messages-title">
      <h1 id="messages-title" className="visually-hidden">
        Messages
      </h1>

      {convos.length === 0 ? (
        <div className={styles.empty}>
          <p className={styles.emptyTitle}>No conversations yet</p>
          <p>
            Message someone from the <Link to="/community?tab=connect">Community</Link>, request a{' '}
            <Link to="/community?tab=mentors">mentor session</Link>, or ask a seller for a quote from any material’s
            “where to buy”.
          </p>
        </div>
      ) : (
        <div className={styles.layout}>
          <nav className={styles.list} aria-label="Conversations">
            <ul>
              {convos.map((cv) => (
                <li key={cv.key}>
                  <button type="button" className={styles.convo} aria-current={cv.key === active?.key ? 'true' : undefined} onClick={() => open(cv)}>
                    <Avatar name={cv.name} tint={cv.tint} size="md" />
                    <span className={styles.convoText}>
                      <span className={styles.convoName}>{cv.name}</span>
                      <span className={styles.convoSub}>{cv.sub}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </nav>

          {active && (
            <div className={styles.thread}>
              <header className={styles.head}>
                <Avatar name={active.name} tint={active.tint} size="lg" />
                <div>
                  <h2 className={styles.name}>{active.name}</h2>
                  <p className={styles.sub}>{active.sub}</p>
                </div>
              </header>

              <div className={styles.body} role="log" aria-label={`Conversation with ${active.name}`}>
                {mentorReqs.map((r) => (
                  <div key={r.id} className={styles.request}>
                    <span className={styles.reqKind}>Mentor session request · {day(r.sentAt)}</span>
                    <p className={styles.reqMain}>{r.topic}</p>
                    <p className={styles.reqLine}>
                      {FORMATS.find((f) => f.id === r.format)?.long} · {r.times}
                    </p>
                    {r.need && <p className={styles.reqNeed}>“{r.need}”</p>}
                    <span className={styles.status}>requested</span>
                  </div>
                ))}
                {quoteReqs.map((q) => (
                  <div key={q.id} className={styles.request}>
                    <span className={styles.reqKind}>Quote request · {day(q.sentAt)}</span>
                    <p className={styles.reqMain}>{q.materialId ? byId(q.materialId)?.name : 'Fabric quote'}</p>
                    {q.materialId && (
                      <p className={styles.reqLine}>
                        <Link to={`/material/${q.materialId}/sellers`}>see the listing</Link>
                      </p>
                    )}
                    <span className={styles.status}>requested</span>
                  </div>
                ))}
                <p className={styles.coming}>messaging is coming next</p>
              </div>

              <form className={styles.composer} onSubmit={(e) => e.preventDefault()}>
                <label htmlFor="message-input" className="visually-hidden">
                  Message {active.name}
                </label>
                <input id="message-input" className={styles.input} placeholder={`Message ${active.name}…`} disabled />
                <button type="submit" className={styles.send} disabled>
                  send
                </button>
              </form>
            </div>
          )}
        </div>
      )}
      <p className={styles.fine}>Community people are examples. Nothing is sent from this prototype yet.</p>
    </section>
  )
}
