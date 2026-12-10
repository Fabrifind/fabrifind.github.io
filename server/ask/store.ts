import { mkdirSync, readFileSync, writeFileSync, existsSync, renameSync } from 'node:fs'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import type { CitedSource } from './answer.ts'

export type StoredMessage = {
  id: string
  role: 'user' | 'assistant'
  text: string
  at: string
  sources?: CitedSource[]
  usedWeb?: boolean
}

export type Conversation = { id: string; created: string; updated: string; title: string; messages: StoredMessage[] }

/**
 * Conversations as one JSON file each under .data/ask-fabrifind/ (git-ignored).
 * Each conversation is independent: context only ever comes from its own file.
 * Small and dependency-free; swap for a database behind the same methods later.
 */
export class ConversationStore {
  private dir: string
  constructor(root: string) {
    this.dir = join(root, '.data/ask-fabrifind/conversations')
    mkdirSync(this.dir, { recursive: true })
  }

  private path(id: string) {
    if (!/^[0-9a-f-]{36}$/.test(id)) throw new Error('bad id')
    return join(this.dir, `${id}.json`)
  }

  create(): Conversation {
    const now = new Date().toISOString()
    const c = { id: randomUUID(), created: now, updated: now, title: '', messages: [] }
    this.save(c)
    return c
  }

  get(id: string): Conversation | null {
    try {
      const p = this.path(id)
      return existsSync(p) ? (JSON.parse(readFileSync(p, 'utf8')) as Conversation) : null
    } catch {
      return null
    }
  }

  /** The question and its answer are stored together, so a failed turn leaves no half-exchange. */
  appendExchange(c: Conversation, user: StoredMessage, reply: StoredMessage) {
    c.messages.push(user, reply)
    c.updated = reply.at
    if (!c.title) c.title = user.text.slice(0, 80)
    this.save(c)
  }

  private save(c: Conversation) {
    const p = this.path(c.id)
    writeFileSync(`${p}.tmp`, JSON.stringify(c, null, 1))
    renameSync(`${p}.tmp`, p)
  }
}

export const newId = () => randomUUID()
