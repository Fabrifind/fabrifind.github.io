import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  createConversation,
  getConversation,
  getStatus,
  sendMessage,
  type AskError,
  type AskMessage,
  type Stage,
  type Status,
} from './api'
import { EXAMPLES } from './example'
import { LOCAL_STARTERS, answerLocally, type LocalState } from './local/engine'
import { clueKey } from './local/describe'
import { useMode } from '../mode/ModeContext'
import { usePriorities } from '../discover/PrioritiesContext'
import { useSaved } from '../saved/SavedContext'

/** One Ask Fabrifind conversation, kept in this browser. */
export type Conversation = {
  id: string
  /** the example's title, or the first question shortened */
  title: string
  messages: AskMessage[]
  updatedAt: number
  /** a prepared example conversation (example mode only) */
  exampleId?: string
  /** how many of the example's prepared turns have been played */
  step?: number
  /** the server's conversation, once a live question has been sent */
  serverId?: string
  /** answered in the browser (no AI key): the brief and the fabric being talked about */
  local?: LocalState
}

type Ask = {
  /** null while checking, then whether the server has its AI key */
  status: Status | null
  statusError: AskError | null
  /** the sidebar list: your own chats (newest first), then the prepared examples in example mode */
  conversations: Conversation[]
  /** the open conversation, or null for a new one not yet started */
  activeId: string | null
  active: Conversation | null
  messages: AskMessage[]
  /** the question being answered in the open conversation (shown straight away), and how far along it is */
  pending: { text: string; stage: Stage } | null
  /** a question is being answered somewhere: nothing else can be sent until it's back */
  busy: boolean
  error: (AskError & { text: string }) | null
  draft: string
  setDraft: (v: string) => void
  send: (text: string) => void
  /** a new conversation that starts with this question (search results, a material page) */
  startWith: (text: string) => void
  retry: () => void
  dismissError: () => void
  newConversation: () => void
  selectConversation: (id: string) => void
  /** opens a conversation; a prepared example not played yet plays its first question there, and only there */
  openConversation: (id: string) => void
  /** no AI service yet: prepared example conversations instead */
  exampleMode: boolean
  /** suggested next questions for the open conversation */
  quickReplies: string[]
  /** a described fabric: the clues taken out of one answer ("I heard: … ×") */
  removeClues: (messageId: string, removed: string[]) => void
}

const LIST = 'fabrifind.ask.conversations'
const OPEN = 'fabrifind.ask.open'
const OLD = 'fabrifind.ask.conversation'
const DRAFT = 'fabrifind.ask.draft'

/** Shown on a new conversation while the AI service is connected. */
const STARTERS = [
  'I’m designing a relaxed summer shirt.',
  'I want a silk for a kurta that isn’t shiny.',
  'Is Tencel more sustainable than viscose?',
]

const norm = (x: string) => x.replace(/[’']/g, "'").trim().toLowerCase()
const same = (a: string, b: string) => norm(a) === norm(b)
const exConvId = (exampleId: string) => `ex-${exampleId}`
const uid = (p: string) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

/** The first question, cut at a word to about 34 characters. */
export function shortTitle(q: string) {
  const t = q.trim().replace(/\s+/g, ' ')
  if (t.length <= 36) return t
  const cut = t.slice(0, 34)
  return `${cut.slice(0, cut.lastIndexOf(' ') > 18 ? cut.lastIndexOf(' ') : 34).replace(/[,.;:]$/, '')}…`
}

const AskCtx = createContext<Ask | null>(null)

const read = (k: string) => {
  try {
    return localStorage.getItem(k)
  } catch {
    return null
  }
}
const write = (k: string, v: string | null) => {
  try {
    if (v == null) localStorage.removeItem(k)
    else localStorage.setItem(k, v)
  } catch {
    /* private window or storage full: it still works for this visit */
  }
}
/** The old "prepared questions only" reply is gone: drop it, and the question it answered, from saved chats. */
const OLD_REPLY = /^I can only answer the prepared questions/
const withoutOldReply = (c: Conversation): Conversation => {
  const at = c.messages.findIndex((m) => m.role === 'assistant' && OLD_REPLY.test(m.text))
  if (at < 0) return c
  const messages = c.messages.filter((m, i) => !(OLD_REPLY.test(m.text) || (i < c.messages.length - 1 && OLD_REPLY.test(c.messages[i + 1].text))))
  return { ...c, messages }
}
const readList = (): Conversation[] => {
  try {
    const v = JSON.parse(read(LIST) ?? '[]')
    return Array.isArray(v) ? v.filter((c) => c && typeof c.id === 'string' && Array.isArray(c.messages)).map(withoutOldReply) : []
  } catch {
    return []
  }
}

/**
 * Ask Fabrifind's conversations sit above the routes, so leaving for the library and
 * coming back keeps them. Each is stored in this browser (and, when live, on the server
 * too, which keeps the context for follow-up questions). A new conversation starts empty.
 */
export function AskProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status | null>(null)
  const [statusError, setStatusError] = useState<AskError | null>(null)
  const [list, setList] = useState<Conversation[]>(readList)
  const [activeId, setActiveId] = useState<string | null>(() => read(OPEN))
  const [pending, setPending] = useState<{ convId: string | null; text: string; stage: Stage } | null>(null)
  const [error, setError] = useState<(AskError & { text: string; convId: string | null }) | null>(null)
  const [draft, setDraftState] = useState(() => read(DRAFT) ?? '')
  const inflight = useRef<AbortController | null>(null)
  const { mode } = useMode()
  const { priorities } = usePriorities()
  const { sent } = useSaved()
  const sampleCount = sent.reduce((n, r) => n + r.items.length, 0)
  const timers = useRef<number[]>([])
  const exampleMode = statusError !== null || (status !== null && !status.configured)

  // every change to the list is saved
  useEffect(() => {
    write(LIST, JSON.stringify(list))
  }, [list])
  useEffect(() => {
    write(OPEN, activeId)
  }, [activeId])
  // another tab changed the list: take its copy, so neither overwrites the other
  useEffect(() => {
    const onStorage = (e: StorageEvent) => e.key === LIST && setList(readList())
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const setDraft = useCallback((v: string) => {
    setDraftState(v)
    write(DRAFT, v || null)
  }, [])

  const checkStatus = useCallback(() => {
    getStatus()
      .then((s) => {
        setStatus(s)
        setStatusError(null)
      })
      .catch((e: AskError) => setStatusError(e))
  }, [])

  useEffect(() => {
    checkStatus()
    // the single conversation kept before there was a list: bring it in once
    const old = read(OLD)
    if (old) {
      write(OLD, null)
      getConversation(old)
        .then((c) => {
          if (!c.messages.length) return
          const first = c.messages.find((m) => m.role === 'user')?.text ?? 'Earlier conversation'
          const conv: Conversation = { id: uid('c'), title: shortTitle(first), messages: c.messages, updatedAt: Date.now(), serverId: old }
          setList((l) => [conv, ...l])
        })
        .catch(() => {})
    }
    return () => timers.current.forEach(clearTimeout)
  }, [checkStatus])

  // in example mode, each prepared example is a conversation of its own in the list
  useEffect(() => {
    if (!exampleMode) return
    setList((l) => {
      const missing = EXAMPLES.filter((e) => !l.some((c) => c.exampleId === e.id))
      if (!missing.length) return l
      return [...l, ...missing.map((e): Conversation => ({ id: exConvId(e.id), title: e.title, messages: [], updatedAt: 0, exampleId: e.id, step: 0 }))]
    })
  }, [exampleMode])

  const patch = useCallback((id: string, fn: (c: Conversation) => Conversation) => {
    setList((l) => l.map((c) => (c.id === id ? fn(c) : c)))
  }, [])

  /** The open conversation, or a new one made from this first question. */
  const ensureConv = useCallback(
    (firstQuestion: string, fresh = false): string => {
      const open = !fresh && activeId && list.find((c) => c.id === activeId && (!c.exampleId || exampleMode))
      if (open) return open.id
      const conv: Conversation = { id: uid('c'), title: shortTitle(firstQuestion), messages: [], updatedAt: Date.now() }
      setList((l) => [conv, ...l])
      setActiveId(conv.id)
      return conv.id
    },
    [activeId, list, exampleMode],
  )

  /** An example turn plays out like the real thing (stages, then the answer), from prepared text. */
  const playExample = useCallback(
    (convId: string, t: string, exampleId: string | null, step: number) => {
      const ex = EXAMPLES.find((e) => e.id === exampleId)
      const turn = ex?.turns[step]
      const matches = !!turn && same(turn.question, t)
      const mid = () => uid('ex')
      setDraft('')
      setError(null)
      setPending({ convId, text: t, stage: 'library' })
      timers.current.forEach(clearTimeout)
      const stages = matches
        ? [
            window.setTimeout(
              () => setPending({ convId, text: t, stage: turn.sources.some((x) => x.kind === 'curated') ? 'curated' : 'thinking' }),
              700,
            ),
            window.setTimeout(() => setPending({ convId, text: t, stage: 'thinking' }), 1400),
          ]
        : []
      timers.current = [
        ...stages,
        window.setTimeout(
          () => {
            // the stage timers must not bring the loading bubble back after the answer
            timers.current.forEach(clearTimeout)
            timers.current = []
            const user: AskMessage = { id: mid(), role: 'user', text: t, example: true }
            if (!matches) return setPending(null)
            const reply: AskMessage = { id: mid(), role: 'assistant', text: turn!.answer, sources: turn.sources, example: true }
            patch(convId, (c) => ({
              ...c,
              messages: [...c.messages, user, reply],
              updatedAt: c.exampleId ? c.updatedAt : Date.now(),
              step: matches ? step + 1 : c.step,
            }))
            setPending(null)
          },
          matches ? 2100 : 700,
        ),
      ]
    },
    [patch, setDraft],
  )

  /**
   * No AI key: the answer is worked out in the browser from the library, the search and
   * your sample requests, then shown after a short "checking" pause like a live one.
   */
  const playLocal = useCallback(
    (convId: string, t: string, state: LocalState) => {
      const ans = answerLocally(t, state, { mode, priorities, sampleCount })
      const mid = () => uid('lc')
      setDraft('')
      setError(null)
      setPending({ convId, text: t, stage: 'library' })
      timers.current.forEach(clearTimeout)
      timers.current = [
        window.setTimeout(() => setPending({ convId, text: t, stage: 'thinking' }), 550),
        window.setTimeout(() => {
          timers.current.forEach(clearTimeout)
          timers.current = []
          const user: AskMessage = { id: mid(), role: 'user', text: t, at: new Date().toISOString() }
          const reply: AskMessage = { id: mid(), role: 'assistant', text: ans.text, sources: ans.sources, local: ans.extra, at: new Date().toISOString() }
          patch(convId, (c) => ({ ...c, messages: [...c.messages, user, reply], local: ans.state, updatedAt: c.exampleId ? c.updatedAt : Date.now() }))
          setPending(null)
        }, 1000),
      ]
    },
    [mode, priorities, sampleCount, patch, setDraft],
  )

  const send = useCallback(
    async (text: string, fresh = false) => {
      const t = text.trim()
      if (!t || pending) return
      if (exampleMode) {
        const open = fresh ? null : (list.find((c) => c.id === activeId) ?? null)
        // 1. the next prepared question of the open example plays there
        const openEx = open?.exampleId ? EXAMPLES.find((e) => e.id === open.exampleId) : null
        if (open && openEx && openEx.turns[open.step ?? 0] && same(openEx.turns[open.step ?? 0].question, t)) {
          return playExample(open.id, t, openEx.id, open.step ?? 0)
        }
        // 2. anything else is answered from the library, in the open conversation (never another one)
        const convId = ensureConv(t, fresh)
        return playLocal(convId, t, list.find((c) => c.id === convId)?.local ?? {})
      }

      const convId = ensureConv(t, fresh)
      // a fabric described from memory: worked out here too, for the cards under the live answer
      const convLocal = fresh ? {} : (list.find((c) => c.id === convId)?.local ?? {})
      const described = answerLocally(t, convLocal, { mode, priorities, sampleCount })
      const describe = described.extra.describe ? described : null
      setError(null)
      setDraft('')
      setPending({ convId, text: t, stage: 'library' })
      const ctrl = new AbortController()
      inflight.current = ctrl
      try {
        let server = list.find((c) => c.id === convId)?.serverId
        if (!server) {
          server = (await createConversation()).id
          const sid = server
          patch(convId, (c) => ({ ...c, serverId: sid }))
        }
        const { user, reply } = await sendMessage(server, t, (stage) => setPending({ convId, text: t, stage }), ctrl.signal)
        if (inflight.current !== ctrl) return
        const withCards: AskMessage = describe ? { ...reply, local: { describe: { ...describe.extra.describe!, live: true } } } : reply
        patch(convId, (c) => ({
          ...c,
          messages: [...c.messages, user, withCards],
          local: describe ? describe.state : c.local,
          updatedAt: Date.now(),
        }))
      } catch (e) {
        if (inflight.current !== ctrl || (e as Error).name === 'AbortError') return
        if (describe) {
          // the live answer failed: the matching from the library still answers
          const at = new Date().toISOString()
          const user: AskMessage = { id: uid('lc'), role: 'user', text: t, at }
          const reply: AskMessage = { id: uid('lc'), role: 'assistant', text: describe.text, sources: describe.sources, local: describe.extra, at }
          patch(convId, (c) => ({ ...c, messages: [...c.messages, user, reply], local: describe.state, updatedAt: Date.now() }))
          return
        }
        const err = e as AskError
        setError({ code: err.code ?? 'failed', message: err.message ?? 'Something went wrong.', retryAfter: err.retryAfter, text: t, convId })
        if (err.code === 'not_configured' || err.code === 'unreachable') checkStatus()
      } finally {
        if (inflight.current === ctrl) {
          inflight.current = null
          setPending(null)
        }
      }
    },
    [pending, exampleMode, list, activeId, playExample, playLocal, patch, ensureConv, setDraft, checkStatus, mode, priorities, sampleCount],
  )

  const removeClues = useCallback(
    (messageId: string, removed: string[]) => {
      const conv = list.find((c) => c.messages.some((m) => m.id === messageId))
      if (!conv) return
      const last = [...conv.messages].reverse().find((m) => m.local?.describe)
      patch(conv.id, (c) => {
        const messages = c.messages.map((m) =>
          m.id === messageId && m.local?.describe ? { ...m, local: { ...m.local, describe: { ...m.local.describe, removed } } } : m,
        )
        // the newest description: follow-ups work from the clues that are left
        const msg = messages.find((m) => m.id === messageId)
        const d = c.local?.describe
        const local =
          last?.id === messageId && d && msg?.local?.describe
            ? { ...c.local, describe: { ...d, clues: msg.local.describe.clues.filter((x) => !removed.includes(clueKey(x))) } }
            : c.local
        return { ...c, messages, local }
      })
    },
    [list, patch],
  )

  const retry = useCallback(() => {
    if (error) send(error.text)
  }, [error, send])

  const newConversation = useCallback(() => {
    setActiveId(null)
    setError(null)
  }, [])

  const selectConversation = useCallback((id: string) => {
    setActiveId(id)
    setError(null)
  }, [])

  const openConversation = useCallback(
    (id: string) => {
      setActiveId(id)
      setError(null)
      const c = list.find((x) => x.id === id)
      const ex = c?.exampleId ? EXAMPLES.find((e) => e.id === c.exampleId) : null
      // an example not played yet starts with its first question, in its own conversation
      if (c && ex && c.messages.length === 0 && !pending) playExample(c.id, ex.turns[0].question, ex.id, 0)
    },
    [list, pending, playExample],
  )

  const value = useMemo((): Ask => {
    const visible = list
      .filter((c) => (c.exampleId ? exampleMode : c.messages.length > 0 || c.id === pending?.convId))
      .sort((a, b) => {
        if (!!a.exampleId !== !!b.exampleId) return a.exampleId ? 1 : -1
        if (a.exampleId && b.exampleId)
          return EXAMPLES.findIndex((e) => e.id === a.exampleId) - EXAMPLES.findIndex((e) => e.id === b.exampleId)
        return b.updatedAt - a.updatedAt
      })
    const active = visible.find((c) => c.id === activeId) ?? null
    const here = (x: { convId: string | null } | null) => !!x && x.convId === (active?.id ?? null)

    let quickReplies: string[] = []
    const lastLocal = [...(active?.messages ?? [])].reverse().find((m) => m.role === 'assistant')?.local
    if (exampleMode) {
      const ex = active?.exampleId ? EXAMPLES.find((e) => e.id === active.exampleId) : null
      const next = ex?.turns[active!.step ?? 0]?.question
      // an example offers its next prepared question; your own chats, the answer's next questions
      if (next && !lastLocal) quickReplies.push(next)
      else if (lastLocal?.suggestions) quickReplies = lastLocal.suggestions
      else if (!active || active.messages.length === 0) quickReplies = LOCAL_STARTERS
      else if (ex) quickReplies = LOCAL_STARTERS
    } else if (!active || active.messages.length === 0) quickReplies = STARTERS

    return {
      status,
      statusError,
      conversations: visible,
      activeId: active?.id ?? null,
      active,
      messages: active?.messages ?? [],
      pending: here(pending) ? { text: pending!.text, stage: pending!.stage } : null,
      busy: pending !== null,
      error: here(error) ? error : null,
      draft,
      setDraft,
      send: (t: string) => void send(t),
      startWith: (t: string) => void send(t, true),
      retry,
      dismissError: () => setError(null),
      newConversation,
      selectConversation,
      openConversation,
      exampleMode,
      quickReplies: quickReplies.slice(0, 3),
      removeClues,
    }
  }, [status, statusError, list, activeId, exampleMode, pending, error, draft, setDraft, send, retry, newConversation, selectConversation, openConversation, removeClues])

  return <AskCtx.Provider value={value}>{children}</AskCtx.Provider>
}

export function useAsk() {
  const v = useContext(AskCtx)
  if (!v) throw new Error('useAsk needs <AskProvider>')
  return v
}
