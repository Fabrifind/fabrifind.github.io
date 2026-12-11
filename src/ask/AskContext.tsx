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
import { EXAMPLES, EXAMPLE_FREE_TEXT_REPLY } from './example'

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
  retry: () => void
  dismissError: () => void
  newConversation: () => void
  selectConversation: (id: string) => void
  /** no AI service yet: prepared example conversations instead */
  exampleMode: boolean
  /** suggested next questions for the open conversation */
  quickReplies: string[]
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
const readList = (): Conversation[] => {
  try {
    const v = JSON.parse(read(LIST) ?? '[]')
    return Array.isArray(v) ? v.filter((c) => c && typeof c.id === 'string' && Array.isArray(c.messages)) : []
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
    (firstQuestion: string): string => {
      const open = activeId && list.find((c) => c.id === activeId && (!c.exampleId || exampleMode))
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
            const reply: AskMessage = matches
              ? { id: mid(), role: 'assistant', text: turn!.answer, sources: turn.sources, example: true }
              : { id: mid(), role: 'assistant', text: EXAMPLE_FREE_TEXT_REPLY, example: true }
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

  const send = useCallback(
    async (text: string) => {
      const t = text.trim()
      if (!t || pending) return
      if (exampleMode) {
        const open = list.find((c) => c.id === activeId) ?? null
        // 1. the next prepared question of the open example
        const openEx = open?.exampleId ? EXAMPLES.find((e) => e.id === open.exampleId) : null
        if (open && openEx && openEx.turns[open.step ?? 0] && same(openEx.turns[open.step ?? 0].question, t)) {
          return playExample(open.id, t, openEx.id, open.step ?? 0)
        }
        // 2. the next question of another example, or its opening line: carry on (or start again) there
        for (const ex of EXAMPLES) {
          const conv = list.find((c) => c.exampleId === ex.id)
          if (!conv) continue
          const step = conv.step ?? 0
          if (ex.turns[step] && same(ex.turns[step].question, t)) {
            setActiveId(conv.id)
            return playExample(conv.id, t, ex.id, step)
          }
          if (same(ex.turns[0].question, t)) {
            patch(conv.id, (c) => ({ ...c, messages: [], step: 0 }))
            setActiveId(conv.id)
            return playExample(conv.id, t, ex.id, 0)
          }
        }
        // 3. anything else gets the friendly "prepared questions only" reply
        return playExample(ensureConv(t), t, null, 0)
      }

      const convId = ensureConv(t)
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
        patch(convId, (c) => ({ ...c, messages: [...c.messages, user, reply], updatedAt: Date.now() }))
      } catch (e) {
        if (inflight.current !== ctrl || (e as Error).name === 'AbortError') return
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
    [pending, exampleMode, list, activeId, playExample, patch, ensureConv, setDraft, checkStatus],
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
    if (exampleMode) {
      const ex = active?.exampleId ? EXAMPLES.find((e) => e.id === active.exampleId) : null
      if (ex) {
        const next = ex.turns[active!.step ?? 0]?.question
        if (next) quickReplies.push(next)
      }
      for (const other of EXAMPLES) {
        if (other.id === ex?.id) continue
        const conv = list.find((c) => c.exampleId === other.id)
        // carry on where that example was left, or start it
        quickReplies.push(other.turns[conv?.step ?? 0]?.question ?? other.turns[0].question)
      }
      if (ex && !quickReplies.length) quickReplies = [ex.turns[0].question]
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
      retry,
      dismissError: () => setError(null),
      newConversation,
      selectConversation,
      exampleMode,
      quickReplies: quickReplies.slice(0, 3),
    }
  }, [status, statusError, list, activeId, exampleMode, pending, error, draft, setDraft, send, retry, newConversation, selectConversation])

  return <AskCtx.Provider value={value}>{children}</AskCtx.Provider>
}

export function useAsk() {
  const v = useContext(AskCtx)
  if (!v) throw new Error('useAsk needs <AskProvider>')
  return v
}
