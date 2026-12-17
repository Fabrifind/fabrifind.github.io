import { useCallback, useEffect, useMemo, useState } from 'react'
import { byId, materials } from '../data/materials'
import { MENTORS, personById, FORMATS } from '../community/seed'
import { useCommunity } from '../community/CommunityContext'
import { readQuotes, type QuoteRequest } from './quotes'
import { useSaved } from '../saved/SavedContext'
import { sellerReply } from './sellerReply'

/**
 * Message threads with sellers and people (demo: nothing leaves the browser).
 * A few example threads are seeded on the first visit; messages you send, quote
 * requests and mentor requests are added to the matching thread.
 */

/**
 * `fabrifind`: a reply worked out from the seller's listing (never written as the seller).
 * `example`: part of a seeded example conversation.
 */
export type ThreadMsg = {
  id: string
  from: 'me' | 'them' | 'fabrifind'
  text: string
  at: string
  example?: boolean
  link?: { to: string; label: string; external?: boolean }
}
/** A quote or mentor request, shown as a small card in the thread. */
export type ThreadRequest = { id: string; kind: 'quote' | 'mentor'; title: string; lines: string[]; link?: { to: string; label: string }; at: string }

export type Thread = {
  key: string
  kind: 'person' | 'seller'
  id: string
  name: string
  /** "seller", "mentor", "designer" */
  role: string
  /** "Fabric seller · replies within a day" */
  note: string
  href: string
  hrefLabel: string
  messages: ThreadMsg[]
  requests: ThreadRequest[]
  unread: boolean
  /** the time of the latest message or request */
  at: string
  /** the latest message or request, one line, "You: " when you sent it */
  last: string
  /** a Fabrifind reply is on its way: "Checking the listing" */
  checking: boolean
}

type Stored = { sent: Record<string, ThreadMsg[]>; read: string[]; seededAt: string }

const KEY = 'fabrifind.messages'

const hoursAgo = (h: number, from: Date) => new Date(from.getTime() - h * 3600_000).toISOString()
/** The latest given weekday (0 = Sunday) before today, at a set hour. */
const lastWeekday = (wd: number, hour: number, from: Date) => {
  const d = new Date(from)
  d.setHours(hour, 0, 0, 0)
  do d.setDate(d.getDate() - 1)
  while (d.getDay() !== wd)
  return d.toISOString()
}

type Seed = Omit<Thread, 'requests' | 'unread' | 'at' | 'last' | 'checking'> & { unread?: boolean }

function seeds(from: Date): Seed[] {
  const suv = hoursAgo(2, from)
  const mon = lastWeekday(1, 15, from)
  const sun = lastWeekday(0, 11, from)
  return [
    {
      ...sellerBase('Suvetah'),
      unread: true,
      messages: [
        { id: 'seed-suv-1', example: true, from: 'me', text: 'Hi! Do you have the pure hemp (SU-HF-203) in a natural, undyed shade?', at: hoursAgo(3.2, from) },
        { id: 'seed-suv-2', example: true, from: 'them', text: 'Yes, we have it in natural and in a few dyed shades. Cuts start at 0.5 m (₹500).', at: hoursAgo(2.6, from) },
        { id: 'seed-suv-3', example: true, from: 'me', text: 'Natural is perfect. How long does a 0.5 m sample take to reach Mumbai?', at: suv },
      ],
    },
    {
      ...sellerBase('HP Singh'),
      messages: [
        { id: 'seed-hps-1', example: true, from: 'me', text: 'Could you send me a quote for 20s natural hemp, 3 m?', at: lastWeekday(1, 11, from) },
        { id: 'seed-hps-2', example: true, from: 'them', text: 'Quote for 20s natural hemp\n₹990/m, so ₹2,970 for 3 m. Dispatch in 3–4 working days.', at: mon },
      ],
    },
    {
      key: 'p:ananya-r',
      kind: 'person',
      id: 'ananya-r',
      name: 'Ananya R.',
      role: 'mentor',
      note: 'Mentor · Textile faculty, Ahmedabad',
      href: '/community?tab=mentors',
      hrefLabel: 'View profile',
      messages: [
        { id: 'seed-ana-1', example: true, from: 'me', text: 'I’ve made a drape test of hemp and eri side by side. Would you have a look?', at: lastWeekday(0, 9, from) },
        { id: 'seed-ana-2', example: true, from: 'them', text: 'Happy to look at your drape test\nSend two photos: the swatches hanging still, and one moving.', at: sun },
      ],
    },
  ]
}

function sellerBase(name: string): Omit<Seed, 'messages'> {
  const m = materials.find((x) => x.sourcing.some((s) => s.seller === name))
  return {
    key: `s:${name}`,
    kind: 'seller',
    id: name,
    name,
    role: 'seller',
    note: 'Fabric seller · Fabrifind answers from their listing',
    href: m ? `/material/${m.id}/sellers` : '/library',
    hrefLabel: 'View seller',
  }
}

function personBase(id: string): Omit<Seed, 'messages'> | null {
  const p = personById(id)
  if (!p) return null
  const mentor = MENTORS.some((x) => x.personId === id)
  return {
    key: `p:${id}`,
    kind: 'person',
    id,
    name: p.name,
    role: mentor ? 'mentor' : p.title.toLowerCase(),
    note: `${mentor ? 'Mentor · ' : ''}${p.title} · ${p.city}`,
    href: mentor ? '/community?tab=mentors' : '/community?tab=connect',
    hrefLabel: 'View profile',
  }
}

function readStored(): Stored {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (v && typeof v === 'object' && v.sent && Array.isArray(v.read) && v.seededAt) return v
  } catch {
    /* fall through */
  }
  return { sent: {}, read: [], seededAt: new Date().toISOString() }
}
const writeStored = (s: Stored) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(s))
  } catch {
    /* storage off: it works for this visit */
  }
}

const firstLine = (t: string) => t.split('\n')[0].replace(/\.$/, '')

/** "2h", "Mon", "3 Dec" */
export function when(iso: string, now = Date.now()) {
  const t = new Date(iso).getTime()
  const mins = Math.max(0, Math.round((now - t) / 60000))
  if (mins < 1) return 'now'
  if (mins < 60) return `${mins}m`
  if (mins < 24 * 60) return `${Math.round(mins / 60)}h`
  if (mins < 7 * 24 * 60) return new Date(t).toLocaleDateString('en-GB', { weekday: 'short' })
  return new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

const day = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })

/** Every thread (newest first), plus sending and marking read. `extra` keeps a thread from the address listed. */
/** About how long "Checking the listing" shows before a reply. */
const REPLY_MS = 1100

export function useThreads(extra: { person?: string | null; seller?: string | null }, quotesVersion = 0) {
  const c = useCommunity()
  const { sent } = useSaved()
  const [stored, setStored] = useState<Stored>(readStored)
  const [quotes, setQuotes] = useState<QuoteRequest[]>(readQuotes)
  // replies are stored at once, with the time they "arrive": until then the thread shows "Checking the listing"
  const [now, setNow] = useState(() => Date.now())
  const nextReply = useMemo(() => {
    const times = Object.values(stored.sent)
      .flat()
      .map((m) => new Date(m.at).getTime())
      .filter((t) => t > now)
    return times.length ? Math.min(...times) : null
  }, [stored, now])
  useEffect(() => {
    if (nextReply == null) return
    const id = window.setTimeout(() => setNow(Date.now()), Math.max(0, nextReply - Date.now()) + 20)
    return () => window.clearTimeout(id)
  }, [nextReply])

  useEffect(() => setQuotes(readQuotes()), [quotesVersion])
  useEffect(() => writeStored(stored), [stored])

  const threads = useMemo(() => {
    const base = new Map<string, Seed>()
    seeds(new Date(stored.seededAt)).forEach((s) => base.set(s.key, s))
    const addSeller = (name: string) => {
      if (!base.has(`s:${name}`)) base.set(`s:${name}`, { ...sellerBase(name), messages: [] })
    }
    const addPerson = (id: string) => {
      const p = personBase(id)
      if (p && !base.has(p.key)) base.set(p.key, { ...p, messages: [] })
    }
    if (extra.seller) addSeller(extra.seller)
    if (extra.person) addPerson(extra.person)
    quotes.forEach((q) => addSeller(q.seller))
    c.requests.forEach((r) => addPerson(r.mentorId))

    const list: Thread[] = [...base.values()].map((s) => {
      const requests: ThreadRequest[] = [
        ...quotes
          .filter((q) => s.kind === 'seller' && q.seller === s.id)
          .map((q): ThreadRequest => ({
            id: q.id,
            kind: 'quote',
            title: q.materialId ? `Quote request · ${byId(q.materialId)?.name ?? 'fabric'}` : 'Quote request',
            lines: [`Sent ${day(q.sentAt)} · ${q.status}`],
            link: q.materialId ? { to: `/material/${q.materialId}/sellers`, label: 'see the listing' } : undefined,
            at: q.sentAt,
          })),
        ...c.requests
          .filter((r) => s.kind === 'person' && r.mentorId === s.id)
          .map((r): ThreadRequest => ({
            id: r.id,
            kind: 'mentor',
            title: `Mentor session request · ${r.topic}`,
            lines: [`${FORMATS.find((f) => f.id === r.format)?.long ?? ''} · ${r.times}`, ...(r.need ? [`“${r.need}”`] : []), `Sent ${day(r.sentAt)} · requested`],
            at: r.sentAt,
          })),
      ]
      const all = [...s.messages, ...(stored.sent[s.key] ?? [])].sort((a, b) => a.at.localeCompare(b.at))
      const messages = all.filter((m) => new Date(m.at).getTime() <= now)
      const lastMsg = messages[messages.length - 1]
      const lastReq = [...requests].sort((a, b) => a.at.localeCompare(b.at)).pop()
      const useReq = lastReq && (!lastMsg || lastReq.at > lastMsg.at)
      return {
        ...s,
        messages,
        requests,
        unread: !!s.unread && !stored.read.includes(s.key),
        checking: messages.length < all.length,
        at: (useReq ? lastReq!.at : lastMsg?.at) ?? stored.seededAt,
        last: useReq ? lastReq!.title : lastMsg ? `${lastMsg.from === 'me' ? 'You: ' : lastMsg.from === 'fabrifind' ? 'Fabrifind: ' : ''}${firstLine(lastMsg.text)}` : '',
      }
    })
    return list.sort((a, b) => b.at.localeCompare(a.at))
  }, [stored, quotes, c.requests, extra.person, extra.seller, now])

  const sendTo = useCallback(
    (key: string, text: string) => {
      const t = text.trim()
      if (!t) return
      const at = Date.now()
      const msg: ThreadMsg = { id: `m-${at.toString(36)}`, from: 'me', text: t, at: new Date(at).toISOString() }
      const add: ThreadMsg[] = [msg]
      // a seller thread always gets an answer from the listing, about a second later
      if (key.startsWith('s:')) {
        const seller = key.slice(2)
        const quoted = quotes.find((q) => q.seller === seller && q.materialId)?.materialId ?? null
        const sampled = [...sent].sort((a, b) => b.sentAt.localeCompare(a.sentAt)).flatMap((r) => r.items).find((it) => it.seller === seller)?.materialId ?? null
        const reply = sellerReply(seller, t, quoted ?? sampled, sent, at)
        add.push({ id: `f-${at.toString(36)}`, from: 'fabrifind', text: reply.text, link: reply.link, at: new Date(at + REPLY_MS).toISOString() })
      }
      setNow(at)
      setStored((s) => ({ ...s, sent: { ...s.sent, [key]: [...(s.sent[key] ?? []), ...add] } }))
    },
    [quotes, sent],
  )

  const markRead = useCallback((key: string) => {
    setStored((s) => (s.read.includes(key) ? s : { ...s, read: [...s.read, key] }))
  }, [])

  return { threads, sendTo, markRead }
}
