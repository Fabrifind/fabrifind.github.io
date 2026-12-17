// Ask Fabrifind's client side of server/ask/http.ts. No keys or model calls live here.
import type { LocalExtra } from './local/engine'

export type SourceKind = 'library' | 'curated' | 'web'
export type CitedSource = {
  n: number
  kind: SourceKind
  title: string
  publisher: string
  date: string | null
  url: string
  status?: string
}
export type AskMessage = {
  id: string
  role: 'user' | 'assistant'
  text: string
  at?: string
  sources?: CitedSource[]
  usedWeb?: boolean
  /** part of the prepared example conversation, not a live answer */
  example?: boolean
  /** worked out in the browser from the library (no AI key): fabric cards, tracking, next questions */
  local?: LocalExtra
}
export type Stage = 'library' | 'curated' | 'thinking' | 'web'
export type AskError = { code: string; message: string; retryAfter?: number }
export type Status = { configured: boolean; libraryMaterials: number; curatedDocuments: number }

const BASE = (import.meta.env.VITE_ASK_FABRIFIND_API as string | undefined) ?? '/api/ask-fabrifind'

const unreachable: AskError = {
  code: 'unreachable',
  message:
    window.location.protocol === 'file:'
      ? 'Ask Fabrifind needs its server. Run `npm run serve` (or `npm run dev`) and open the site from there.'
      : 'Couldn’t reach Ask Fabrifind’s server. Check that it’s running and try again.',
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(`${BASE}${path}`, init)
  } catch {
    throw unreachable
  }
  const type = res.headers.get('content-type') ?? ''
  if (!type.includes('json')) throw unreachable
  const body = await res.json()
  if (!res.ok) throw body as AskError
  return body as T
}

export const getStatus = () => call<Status>('/status')
export const createConversation = () => call<{ id: string }>('/conversations', { method: 'POST' })
export const getConversation = (id: string) => call<{ id: string; messages: AskMessage[] }>(`/conversations/${id}`)

/** Sends a question and follows the server's progress events until the stored answer arrives. */
export async function sendMessage(
  id: string,
  text: string,
  onStage: (s: Stage) => void,
  signal: AbortSignal,
): Promise<{ user: AskMessage; reply: AskMessage }> {
  let res: Response
  try {
    res = await fetch(`${BASE}/conversations/${id}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
      signal,
    })
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e
    throw unreachable
  }
  const type = res.headers.get('content-type') ?? ''
  if (!type.includes('text/event-stream')) {
    if (type.includes('json')) throw (await res.json()) as AskError
    throw unreachable
  }

  const reader = res.body!.getReader()
  const dec = new TextDecoder()
  let buf = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    buf += dec.decode(value, { stream: true })
    let cut: number
    while ((cut = buf.indexOf('\n\n')) >= 0) {
      const frame = buf.slice(0, cut)
      buf = buf.slice(cut + 2)
      const event = frame.match(/^event: (.*)$/m)?.[1]
      const data = frame.match(/^data: (.*)$/m)?.[1]
      if (!event || !data) continue
      const payload = JSON.parse(data)
      if (event === 'stage') onStage(payload.stage)
      else if (event === 'message') return payload
      else if (event === 'error') throw payload as AskError
    }
  }
  throw { code: 'failed', message: 'The answer was cut off. Please try again.' } satisfies AskError
}
