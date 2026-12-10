/**
 * A small BM25 index: enough for a few thousand passages, no dependencies.
 * Swap for an embedding store later behind the same `search()` shape.
 */

const STOP = new Set(
  'a an and are as at be but by can do does for from has have how i if in into is it its me my of on or our so than that the their them then there these they this to too us was we what when where which who why will with would you your about any also more most much very just like should could please tell'.split(
    ' ',
  ),
)

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 1 && !STOP.has(t))
    .map(stem)
}

// light stemming so "fabrics"/"fabric", "breathable"/"breathability" meet
function stem(t: string) {
  if (t.length > 5 && t.endsWith('ability')) return t.slice(0, -7)
  if (t.length > 5 && t.endsWith('able')) return t.slice(0, -4)
  if (t.length > 4 && t.endsWith('ies')) return t.slice(0, -3) + 'y'
  if (t.length > 4 && t.endsWith('ing')) return t.slice(0, -3)
  if (t.length > 3 && t.endsWith('es') && !t.endsWith('ses')) return t.slice(0, -2)
  if (t.length > 3 && t.endsWith('s') && !t.endsWith('ss')) return t.slice(0, -1)
  return t
}

export type Passage = { id: string; text: string }

export class Bm25<P extends Passage> {
  private docs: { p: P; tf: Map<string, number>; len: number }[] = []
  private df = new Map<string, number>()
  private avg = 0
  private k1 = 1.4
  private b = 0.7
  constructor(passages: P[]) {
    for (const p of passages) {
      const toks = tokenize(p.text)
      const tf = new Map<string, number>()
      for (const t of toks) tf.set(t, (tf.get(t) ?? 0) + 1)
      for (const t of tf.keys()) this.df.set(t, (this.df.get(t) ?? 0) + 1)
      this.docs.push({ p, tf, len: toks.length })
    }
    this.avg = this.docs.reduce((s, d) => s + d.len, 0) / Math.max(1, this.docs.length)
  }

  get size() {
    return this.docs.length
  }

  /** `weights` lets the latest question count more than earlier turns. */
  search(query: { text: string; weight: number }[], limit: number): { p: P; score: number }[] {
    const q = new Map<string, number>()
    for (const part of query) for (const t of tokenize(part.text)) q.set(t, Math.max(q.get(t) ?? 0, part.weight))
    const N = this.docs.length
    const out: { p: P; score: number }[] = []
    for (const d of this.docs) {
      let s = 0
      for (const [t, w] of q) {
        const f = d.tf.get(t)
        if (!f) continue
        const df = this.df.get(t) ?? 0
        const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5))
        s += w * idf * ((f * (this.k1 + 1)) / (f + this.k1 * (1 - this.b + (this.b * d.len) / this.avg)))
      }
      if (s > 0) out.push({ p: d.p, score: s })
    }
    return out.sort((a, b) => b.score - a.score).slice(0, limit)
  }
}
