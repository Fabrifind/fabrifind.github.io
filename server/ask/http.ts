import type { IncomingMessage, ServerResponse } from 'node:http'
import Anthropic from '@anthropic-ai/sdk'
import { answer, MODEL, type Stage } from './answer.ts'
import { Knowledge } from './knowledge.ts'
import { ConversationStore, newId } from './store.ts'

/**
 * Ask Fabrifind's API, mounted at /api/ask-fabrifind (by the Vite dev/preview servers
 * and by server/index.ts in production). Paths below are relative to that mount.
 *
 *   GET  /status                       → is the AI service configured?
 *   POST /conversations                → { id } a new, empty conversation
 *   GET  /conversations/:id            → the stored conversation
 *   POST /conversations/:id/messages   → { text } ; replies as a server-sent event stream:
 *        event: stage   { stage }               progress (library, curated, thinking, web)
 *        event: message { user, reply }         the stored exchange
 *        event: error   { code, message, retryAfter? }
 *
 * Credentials: ANTHROPIC_API_KEY, read on the server only (from the environment
 * or .env). It never reaches the browser.
 */
export function createAskHandler(root: string, log: { info: (m: string) => void; error: (m: string) => void } = console) {
  const knowledge = new Knowledge(root)
  const store = new ConversationStore(root)
  let client: Anthropic | null = null
  const busy = new Set<string>()
  const hits = new Map<string, number[]>()

  log.info(
    `[ask-fabrifind] library: ${knowledge.materials.length} materials · curated: ${knowledge.curatedDocs} documents · ` +
      (configured() ? `model ${MODEL}` : 'ANTHROPIC_API_KEY not set'),
  )

  function configured() {
    return Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN)
  }

  /** 8 questions a minute per visitor keeps a runaway client from burning the API budget. */
  function limited(ip: string) {
    const now = Date.now()
    const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000)
    if (recent.length >= 8) {
      hits.set(ip, recent)
      return Math.ceil((60_000 - (now - recent[0])) / 1000)
    }
    recent.push(now)
    hits.set(ip, recent)
    return 0
  }

  return async function handle(req: IncomingMessage, res: ServerResponse) {
    const url = new URL(req.url ?? '/', 'http://x')
    const path = url.pathname.replace(/\/+$/, '') || '/'
    try {
      if (req.method === 'GET' && path === '/status') {
        return json(res, 200, {
          configured: configured(),
          model: MODEL,
          libraryMaterials: knowledge.materials.length,
          curatedDocuments: knowledge.curatedDocs,
          webSearch: true,
        })
      }

      if (req.method === 'POST' && path === '/conversations') {
        const c = store.create()
        return json(res, 201, { id: c.id })
      }

      const conv = path.match(/^\/conversations\/([0-9a-f-]{36})(\/messages)?$/)
      if (conv && req.method === 'GET' && !conv[2]) {
        const c = store.get(conv[1])
        return c ? json(res, 200, c) : json(res, 404, { code: 'not_found', message: 'Conversation not found' })
      }

      if (conv && req.method === 'POST' && conv[2]) {
        const c = store.get(conv[1])
        if (!c) return json(res, 404, { code: 'not_found', message: 'Conversation not found' })

        let text = ''
        try {
          text = String((JSON.parse(await readBody(req)) as { text?: unknown }).text ?? '').trim()
        } catch {
          return json(res, 400, { code: 'bad_request', message: 'Expected { text }' })
        }
        if (!text) return json(res, 400, { code: 'bad_request', message: 'Ask a question first.' })
        if (text.length > 2000) return json(res, 400, { code: 'too_long', message: 'Please keep questions under 2,000 characters.' })

        if (!configured()) {
          return json(res, 503, {
            code: 'not_configured',
            message: 'Ask Fabrifind isn’t connected to its AI service yet. Add ANTHROPIC_API_KEY to the server’s .env file and restart it.',
          })
        }
        const wait = limited(String(req.headers['x-forwarded-for'] ?? req.socket.remoteAddress ?? 'local'))
        if (wait) {
          return json(res, 429, { code: 'rate_limited', message: `That’s a lot of questions at once. Try again in ${wait}s.`, retryAfter: wait })
        }
        if (busy.has(c.id)) return json(res, 409, { code: 'busy', message: 'Still answering your last question.' })

        // stream progress, then the answer
        res.writeHead(200, {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
          'X-Accel-Buffering': 'no',
        })
        const send = (event: string, data: unknown) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
        const abort = new AbortController()
        res.on('close', () => abort.abort())
        busy.add(c.id)

        try {
          client ??= new Anthropic({ maxRetries: 2, timeout: 180_000 })
          const result = await answer({
            client,
            knowledge,
            history: c.messages.map((m) => ({ role: m.role, text: m.text })),
            question: text,
            onStage: (stage: Stage) => send('stage', { stage }),
            signal: abort.signal,
          })
          if (!result.text) throw new Error('empty answer')
          const at = new Date().toISOString()
          const user = { id: newId(), role: 'user' as const, text, at }
          const reply = { id: newId(), role: 'assistant' as const, text: result.text, at, sources: result.sources, usedWeb: result.usedWeb }
          store.appendExchange(c, user, reply)
          if (result.searches.length) log.info(`[ask-fabrifind] web searches: ${result.searches.join(' | ')}`)
          send('message', { user, reply })
        } catch (err) {
          if (!abort.signal.aborted) {
            const e = describe(err)
            log.error(`[ask-fabrifind] ${e.code}: ${(err as Error).message}`)
            send('error', e)
          }
        } finally {
          busy.delete(c.id)
          res.end()
        }
        return
      }

      return json(res, 404, { code: 'not_found', message: 'Unknown Ask Fabrifind route' })
    } catch (err) {
      log.error(`[ask-fabrifind] ${(err as Error).stack ?? err}`)
      if (!res.headersSent) json(res, 500, { code: 'failed', message: 'Something went wrong on the server.' })
      else res.end()
    }
  }
}

function describe(err: unknown): { code: string; message: string; retryAfter?: number } {
  if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) {
    return { code: 'not_configured', message: 'The AI service rejected the API key. Check ANTHROPIC_API_KEY on the server.' }
  }
  if (err instanceof Anthropic.RateLimitError) {
    const after = Number(err.headers?.get?.('retry-after')) || 30
    return { code: 'rate_limited', message: `Ask Fabrifind is busy right now. Try again in about ${after}s.`, retryAfter: after }
  }
  if (err instanceof Anthropic.APIConnectionTimeoutError) {
    return { code: 'timeout', message: 'That took too long to answer. Try again, or ask a narrower question.' }
  }
  if (err instanceof Anthropic.APIConnectionError) {
    return { code: 'offline', message: 'The server couldn’t reach the AI service. Check its internet connection and try again.' }
  }
  if (err instanceof Anthropic.APIError && (err.status === 529 || (err.status ?? 0) >= 500)) {
    return { code: 'overloaded', message: 'The AI service is overloaded at the moment. Try again shortly.' }
  }
  if (err instanceof Anthropic.BadRequestError) {
    return { code: 'failed', message: 'The AI service couldn’t process that request.' }
  }
  return { code: 'failed', message: 'Something went wrong while answering. Please try again.' }
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks: Buffer[] = []
    req.on('data', (c: Buffer) => {
      size += c.length
      if (size > 50_000) {
        reject(new Error('too large'))
        req.destroy()
      } else chunks.push(c)
    })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

function json(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(body))
}
