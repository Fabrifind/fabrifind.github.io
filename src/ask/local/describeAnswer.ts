/**
 * Ask Fabrifind's answer to a vague memory of a fabric: "I heard: …", up to three
 * fabrics that could be it, and one question when the top ones are too close to call.
 */
import { byId } from '../../data/materials'
import type { LocalAnswer, LocalState } from './engine'
import {
  NOT_SURE,
  OPENER,
  clueLabel,
  matchDescription,
  mergeClues,
  parseDescription,
  pickQuestion,
  type Clue,
  type Question,
} from './describe'

/** What a conversation remembers about the fabric being described. */
export type DescribeState = {
  /** everything they've said about it, for "Ask the community" */
  text: string
  clues: Clue[]
  base: string | null
  /** questions asked in a row (never more than two) */
  asked: number
  question: Question | null
}

/** What the answer shows: the clues (each can be removed) and whether to show fabrics yet. */
export type DescribeExtra = {
  text: string
  clues: Clue[]
  base: string | null
  removed: string[]
  question: Question | null
  showFabrics: boolean
  /** the live AI answered: its text is shown, with these cards under it */
  live?: boolean
}

const MAX_QUESTIONS = 2
const short = (id: string) => {
  const s = (byId(id)?.name ?? id).replace(/\s*\(.*?\)/g, '').trim()
  return s
}
const lowerName = (s: string) => (/^tencel/i.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1))

/** The answer as plain text, for copying, saving and screen readers. */
export function describeText(d: Pick<DescribeExtra, 'clues' | 'base' | 'question' | 'showFabrics'>): string {
  const lines: string[] = []
  if (d.clues.length) lines.push(`I heard: ${d.clues.map((c) => clueLabel(c, d.base)).join(', ')}.`)
  else lines.push('I couldn’t pick out how it looked or felt from that yet.')
  if (d.showFabrics && d.clues.length) {
    const m = matchDescription(d.clues, d.base)
    if (m.general) lines.push(soundsLike(m.general.fabric.name, m.general.fabric.closest))
    const names = [
      ...(m.general ? [`${m.general.fabric.name} (general description)`] : []),
      ...m.library.slice(0, m.general ? 2 : 3).map((x) => `${short(x.id)} (${x.strength.toLowerCase()})`),
    ]
    lines.push(`This could be: ${names.join(', ')}.`)
  }
  if (d.question) lines.push(d.question.text)
  if (d.showFabrics) lines.push('Order a sample to be sure.')
  return lines.join('\n\n')
}

export const soundsLike = (name: string, closest: string) =>
  `That sounds like ${lowerName(name)}. It isn’t in the library yet. The closest we have is ${short(closest)}.`

function build(d: DescribeState, force: boolean): LocalAnswer & { state: LocalState } {
  const n = d.clues.length
  const canAsk = d.asked < MAX_QUESTIONS && !force
  let question: Question | null = null
  let showFabrics = true

  if (n === 0) {
    // nothing to go on: ask, and show no fabrics
    showFabrics = false
    if (canAsk) question = d.question?.id === OPENER.id ? pickQuestion([], null, []) : OPENER
  } else if (n === 1 && canAsk) {
    question = pickQuestion(d.clues, d.base, [])
    showFabrics = !question
  } else if (canAsk) {
    const m = matchDescription(d.clues, d.base)
    if (m.close) question = pickQuestion(d.clues, d.base, m.library.slice(0, 2).map((x) => x.id))
  }

  const extra: DescribeExtra = { text: d.text, clues: d.clues, base: d.base, removed: [], question, showFabrics }
  const next: DescribeState = { ...d, question, asked: question ? d.asked + 1 : 0 }
  return {
    text: describeText(extra),
    sources: [],
    extra: { describe: extra, suggestions: [] },
    state: { describe: next },
  }
}

/** A new description: "I saw a fabric, soft and cool, it fell like water". */
export function describeAnswer(q: string, state: LocalState): LocalAnswer {
  const p = parseDescription(q)
  const a = build({ text: q.trim(), clues: p.clues, base: p.base, asked: 0, question: null }, false)
  return { ...a, state: { ...state, brief: undefined, describe: a.state.describe } }
}

/**
 * A reply while a description is open: an answer to the question ("Silky", "Not sure"),
 * or more about the fabric ("it was warm too"). null when it's about something else.
 */
export function describeFollowUp(q: string, state: LocalState): LocalAnswer | null {
  const d = state.describe as DescribeState | undefined
  if (!d) return null
  const t = q.trim().toLowerCase().replace(/[.!]+$/, '')
  if (d.question && t === NOT_SURE.toLowerCase()) {
    // no more questions: show what we have
    const a = build({ ...d, question: null }, true)
    return { ...a, state: { ...state, describe: a.state.describe } }
  }
  const p = parseDescription(q)
  if (!p.clues.length) return null
  const answering = !!d.question && d.question.options.some((o) => o.toLowerCase() === t)
  const words = t.split(/\s+/).length
  // short replies, or answers to the question, add to the description; a new long brief doesn't
  if (!answering && words > 12) return null
  // a question ("is it breathable?") or a named fabric is about something else
  if (!answering && (/\?|^(is|does|do|how|what|where|which|can|could|compare|tell)\b/.test(t) || (p.named.length && !/\blike\b|-like\b|\bthan\b/.test(t)))) return null
  const clues = mergeClues(d.clues, p.clues)
  const base = d.base ?? p.base
  const a = build({ text: `${d.text}. ${q.trim()}`, clues, base, asked: d.asked, question: d.question }, false)
  return { ...a, state: { ...state, describe: a.state.describe } }
}
