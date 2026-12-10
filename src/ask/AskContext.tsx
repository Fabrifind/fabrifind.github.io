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
import { EXAMPLES, EXAMPLE_FREE_TEXT_REPLY, type Example } from './example'

type Ask = {
  /** null while checking, then whether the server has its AI key */
  status: Status | null
  statusError: AskError | null
  messages: AskMessage[]
  /** the question being answered (shown straight away), and how far along it is */
  pending: { text: string; stage: Stage } | null
  error: (AskError & { text: string }) | null
  draft: string
  setDraft: (v: string) => void
  send: (text: string) => void
  retry: () => void
  dismissError: () => void
  newConversation: () => void
  /** no AI service yet: show the prepared example conversation instead */
  exampleMode: boolean
  /** the next prepared question in the example being played, or null */
  nextExample: string | null
  /** examples that can be started now: all of them before one is picked, the others once it's finished */
  exampleChoices: { id: string; title: string; question: string }[]
  startExample: (id: string) => void
}

const KEY = 'fabrifind.ask.conversation'
const same = (a: string, b: string) => {
  const norm = (x: string) => x.replace(/[’']/g, "'").trim().toLowerCase()
  return norm(a) === norm(b)
}
const DRAFT = 'fabrifind.ask.draft'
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
    /* private window: the conversation still lives on the server for this visit */
  }
}

/**
 * The Ask Fabrifind conversation sits above the routes, so leaving for the library
 * and coming back keeps it. The server stores each conversation; this browser
 * only remembers which one is open. A new conversation starts with no context.
 */
export function AskProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status | null>(null)
  const [statusError, setStatusError] = useState<AskError | null>(null)
  const [id, setId] = useState<string | null>(() => read(KEY))
  const [messages, setMessages] = useState<AskMessage[]>([])
  const [pending, setPending] = useState<Ask['pending']>(null)
  const [error, setError] = useState<Ask['error']>(null)
  const [draft, setDraftState] = useState(() => read(DRAFT) ?? '')
  const inflight = useRef<AbortController | null>(null)
  const [exMessages, setExMessages] = useState<AskMessage[]>([])
  const [exStep, setExStep] = useState(0)
  const [exId, setExId] = useState<string | null>(null)
  const active = EXAMPLES.find((e) => e.id === exId) ?? null
  const exampleMode = statusError !== null || (status !== null && !status.configured)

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
    const saved = read(KEY)
    if (saved)
      getConversation(saved)
        .then((c) => setMessages(c.messages))
        .catch(() => {
          // gone (or the server moved): start fresh
          write(KEY, null)
          setId(null)
        })
  }, [checkStatus])

  const send = useCallback(
    async (text: string) => {
      const t = text.trim()
      if (!t || pending) return
      if (exampleMode) {
        // a typed question matching an example's opening line starts that example
        const opener = !active && EXAMPLES.find((e) => same(e.turns[0].question, t))
        if (opener) {
          setExId(opener.id)
          playExample(t, opener, 0)
        } else playExample(t, active, exStep)
        return
      }
      setError(null)
      setDraft('')
      setPending({ text: t, stage: 'library' })
      const ctrl = new AbortController()
      inflight.current = ctrl
      try {
        let conv = id
        if (!conv) {
          conv = (await createConversation()).id
          setId(conv)
          write(KEY, conv)
        }
        const { user, reply } = await sendMessage(conv, t, (stage) => setPending({ text: t, stage }), ctrl.signal)
        if (inflight.current !== ctrl) return
        setMessages((m) => [...m, user, reply])
      } catch (e) {
        if (inflight.current !== ctrl || (e as Error).name === 'AbortError') return
        const err = e as AskError
        setError({ code: err.code ?? 'failed', message: err.message ?? 'Something went wrong.', retryAfter: err.retryAfter, text: t })
        if (err.code === 'not_configured' || err.code === 'unreachable') checkStatus()
      } finally {
        if (inflight.current === ctrl) {
          inflight.current = null
          setPending(null)
        }
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [id, pending, setDraft, checkStatus, exampleMode, exStep, active],
  )

  /** The example plays out like the real thing (stages, then the answer), from prepared text. */
  function playExample(t: string, ex: Example | null, step: number) {
    const turn = ex?.turns[step]
    const matches = !!turn && same(turn.question, t)
    const uid = () => `ex-${Math.random().toString(36).slice(2, 9)}`
    setDraft('')
    setError(null)
    setPending({ text: t, stage: 'library' })
    const timers = [
      setTimeout(() => setPending({ text: t, stage: matches && turn.sources.some((x) => x.kind === 'curated') ? 'curated' : 'thinking' }), 700),
      setTimeout(() => setPending({ text: t, stage: 'thinking' }), 1400),
    ]
    setTimeout(() => {
      timers.forEach(clearTimeout)
      const user: AskMessage = { id: uid(), role: 'user', text: t, example: true }
      const reply: AskMessage = matches
        ? { id: uid(), role: 'assistant', text: turn!.answer, sources: turn.sources, example: true }
        : { id: uid(), role: 'assistant', text: EXAMPLE_FREE_TEXT_REPLY, example: true }
      setExMessages((m) => [...m, user, reply])
      if (matches) setExStep(step + 1)
      setPending(null)
    }, matches ? 2100 : 700)
  }

  const retry = useCallback(() => {
    if (error) send(error.text)
  }, [error, send])

  const newConversation = useCallback(() => {
    setExMessages([])
    setExStep(0)
    setExId(null)
    inflight.current?.abort()
    inflight.current = null
    write(KEY, null)
    setId(null)
    setMessages([])
    setPending(null)
    setError(null)
    setDraft('')
  }, [setDraft])

  const value = useMemo(
    () => ({
      status,
      statusError,
      messages: exampleMode ? exMessages : messages,
      pending,
      error,
      draft,
      setDraft,
      send: (t: string) => void send(t),
      retry,
      dismissError: () => setError(null),
      newConversation,
      exampleMode,
      nextExample: exampleMode && active ? (active.turns[exStep]?.question ?? null) : null,
      exampleChoices:
        exampleMode && (!active || exStep >= active.turns.length)
          ? EXAMPLES.filter((e) => e.id !== exId).map((e) => ({ id: e.id, title: e.title, question: e.turns[0].question }))
          : [],
      startExample: (exampleId: string) => {
        const ex = EXAMPLES.find((e) => e.id === exampleId)
        if (!ex || pending) return
        setExMessages([])
        setExId(ex.id)
        setExStep(0)
        playExample(ex.turns[0].question, ex, 0)
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [status, statusError, messages, exMessages, exampleMode, exStep, exId, active, pending, error, draft, setDraft, send, retry, newConversation],
  )
  return <AskCtx.Provider value={value}>{children}</AskCtx.Provider>
}

export function useAsk() {
  const v = useContext(AskCtx)
  if (!v) throw new Error('useAsk needs <AskProvider>')
  return v
}
