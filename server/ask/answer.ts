import Anthropic from '@anthropic-ai/sdk'
import type { Knowledge, KnowledgePassage, Source } from './knowledge.ts'
import { LABELS, SYSTEM_PROMPT, contextBlock } from './prompt.ts'

export const MODEL = 'claude-opus-5-5'

export type Stage = 'library' | 'curated' | 'thinking' | 'web'
export type CitedSource = Source & { n: number }
export type Turn = { role: 'user' | 'assistant'; text: string }
export type Answer = { text: string; sources: CitedSource[]; usedWeb: boolean; searches: string[] }

/**
 * One turn of Ask Fabrifind:
 * question → retrieve library + curated passages → Claude (with web search when
 * those fall short) → keep only citations that point at something real.
 */
export async function answer(opts: {
  client: Anthropic
  knowledge: Knowledge
  history: Turn[]
  question: string
  onStage: (s: Stage, detail?: string) => void
  signal?: AbortSignal
}): Promise<Answer> {
  const { client, knowledge, history, question, onStage, signal } = opts

  onStage('library')
  const earlier = history.filter((t) => t.role === 'user').map((t) => t.text)
  const found = knowledge.retrieve(question, earlier)
  if (found.curated.length) onStage('curated')

  const refs = new Map<string, KnowledgePassage>()
  found.library.forEach((p, i) => refs.set(`L${i + 1}`, p))
  found.curated.forEach((p, i) => refs.set(`C${i + 1}`, p))

  const messages: Anthropic.Beta.BetaMessageParam[] = [
    ...history.slice(-12).map((t) => ({ role: t.role, content: t.text })),
    {
      role: 'user',
      content: `${contextBlock(found.library, found.curated)}\n\n<question>\n${question}\n</question>`,
    },
  ]

  onStage('thinking')
  const web = new Map<string, { title: string; date: string | null }>()
  const searches: string[] = []
  const content: Anthropic.Beta.BetaContentBlock[] = []

  // server-side web search can pause a long turn; continue it a few times at most
  for (let round = 0; round < 4; round++) {
    const stream = client.beta.messages.stream(
      {
        model: MODEL,
        max_tokens: 16000,
        // if a reply is declined by a safety classifier, the API retries it on a fallback model
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: { effort: 'medium' },
        system: [{ type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } }],
        tools: [{ type: 'web_search_20260209', name: 'web_search', max_uses: 4 }],
        messages,
      },
      { signal },
    )
    for await (const ev of stream) {
      if (ev.type === 'content_block_start' && ev.content_block.type === 'server_tool_use') onStage('web')
    }
    const msg = await stream.finalMessage()

    for (const block of msg.content) {
      content.push(block)
      if (block.type === 'server_tool_use' && block.name === 'web_search') {
        const q = (block.input as { query?: string })?.query
        if (q) searches.push(q)
      }
      if (block.type === 'web_search_tool_result' && Array.isArray(block.content)) {
        for (const r of block.content) {
          if (r.type === 'web_search_result') web.set(normalise(r.url), { title: r.title, date: r.page_age ?? null })
        }
      }
      if (block.type === 'text') {
        for (const c of block.citations ?? []) {
          if (c.type === 'web_search_result_location' && !web.has(normalise(c.url))) web.set(normalise(c.url), { title: c.title ?? c.url, date: null })
        }
      }
    }

    if (msg.stop_reason === 'refusal') {
      return {
        text: "I can't help with that one. Ask me about fabrics, garments, sustainability or sourcing and I'll dig in.",
        sources: [],
        usedWeb: false,
        searches,
      }
    }
    if (msg.stop_reason !== 'pause_turn') break
    messages.push({ role: 'assistant', content: msg.content })
  }

  const raw = content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('')
  return { ...finalise(raw, refs, web), usedWeb: searches.length > 0, searches }
}

const normalise = (u: string) => u.trim().replace(/#.*$/, '').replace(/\/+$/, '')

/**
 * Turns the model's draft into what the reader sees: resolves each cited number
 * to a retrieved passage or a URL that really came back from web search, drops
 * anything else (and its markers), renumbers, and strips labels we don't use.
 * Exported for tests.
 */
export function finalise(
  raw: string,
  refs: Map<string, KnowledgePassage>,
  web: Map<string, { title: string; date: string | null }>,
): { text: string; sources: CitedSource[] } {
  let text = raw
  let listed: { n: number; ref?: string; url?: string }[] = []
  const block = text.match(/<sources>([\s\S]*?)<\/sources>/i)
  if (block) {
    try {
      const parsed = JSON.parse(block[1].trim())
      if (Array.isArray(parsed)) listed = parsed
    } catch {
      /* unreadable block: treat as no sources */
    }
    text = text.replace(block[0], '')
  }
  // an unfinished block (cut off) never reaches the reader
  text = text.replace(/<sources>[\s\S]*$/i, '')

  const resolved = new Map<number, Source>()
  for (const s of listed) {
    if (typeof s?.n !== 'number') continue
    if (s.ref && refs.has(s.ref)) resolved.set(s.n, refs.get(s.ref)!.source)
    else if (s.url && web.has(normalise(s.url))) {
      const w = web.get(normalise(s.url))!
      let host = s.url
      try {
        host = new URL(s.url).hostname.replace(/^www\./, '')
      } catch {
        /* keep the raw url */
      }
      resolved.set(s.n, { kind: 'web', title: w.title, publisher: host, date: w.date, url: s.url })
    }
  }

  // one number per distinct source, in order of first appearance
  const order = new Map<number, number>()
  const byKey = new Map<string, number>()
  const sources: CitedSource[] = []
  text = text.replace(/\[(\d{1,2})\]/g, (_, d: string) => {
    const n = Number(d)
    const src = resolved.get(n)
    if (!src) return ''
    if (!order.has(n)) {
      const key = `${src.url}|${src.title}`
      let m = byKey.get(key)
      if (!m) {
        m = sources.length + 1
        byKey.set(key, m)
        sources.push({ ...src, n: m })
      }
      order.set(n, m)
    }
    return `[${order.get(n)}]`
  })
  // [2][2] → [2]
  text = text.replace(/(\[\d+\])(\1)+/g, '$1')

  const allowed = new Set<string>(LABELS)
  text = text.replace(/\[([A-Z][A-Za-z -]{2,24})\]/g, (m, l: string) => (allowed.has(l) ? m : ''))

  text = text
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  return { text, sources }
}
