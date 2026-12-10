import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Bm25, type Passage } from './bm25.ts'

/**
 * The two indexed knowledge sources:
 *  A. the Fabrifind material library: data/materials.json, the same file the site renders
 *     (read directly, so there is one source of truth and no second database)
 *  B. curated research: data/curated/index.json, built by `npm run curate` from the
 *     evidence URLs already in materials.json plus anything listed in data/curated/sources.json
 * Live web research (C) happens at answer time through Claude's web search tool.
 */

export type SourceKind = 'library' | 'curated' | 'web'

export type Source = {
  kind: SourceKind
  title: string
  publisher: string
  date: string | null
  url: string
  /** Fabrifind's own evidence status for library evidence entries */
  status?: string
}

export type KnowledgePassage = Passage & { source: Source; heading: string }

type Material = {
  id: string
  name: string
  alsoCalled: string
  family: string
  leadLine: string
  lenses: Record<string, Record<string, unknown> | undefined>
  evidence: { claim: string; source: string; sourceType: string; url: string | null; status: string; checked: string | null }[]
  sourcing: {
    seller: string
    where: string
    product: string
    gsm: string | null
    width: string | null
    priceINRPerMetre: number | null
    smallestCut: string | null
    moq: string | null
    url: string | null
    note: string | null
    checked: string | null
  }[]
}

type CuratedDoc = {
  id: string
  url: string
  title: string
  publisher: string
  date: string | null
  chunks: string[]
}

const LENS_TITLES: Record<string, string> = {
  basic: 'Properties',
  practical: 'Price & availability',
  application: 'Garments & techniques',
  sustainability: 'Sustainability',
  experiment: 'Working with it',
}

const FIELD_LABELS: Record<string, string> = {
  composition: 'Composition',
  gsm: 'GSM',
  drape: 'Drape',
  breathability: 'Breathability',
  handFeel: 'Hand feel',
  care: 'Care',
  priceINRPerMetre: 'Price (INR per metre)',
  smallestBuy: 'Smallest buy',
  bulkMOQ: 'Bulk MOQ',
  leadTime: 'Lead time',
  whereMade: 'Where made',
  availableInIndia: 'Available in India',
  garments: 'Good for',
  techniques: 'Techniques',
  avoid: 'Avoid',
  process: 'Process',
  certificationsToAskFor: 'Certifications to ask for',
  endOfLife: 'End of life',
  commonIssues: 'Common issues',
}

function fieldText(v: unknown): string | null {
  if (v == null || v === '') return null
  if (Array.isArray(v)) return v.every((x) => typeof x === 'string') && !String(v[0] ?? '').endsWith('.mp4') ? v.join(', ') : null
  if (typeof v === 'object') {
    const o = v as { min?: number | null; max?: number | null }
    if ('min' in o || 'max' in o) {
      if (o.min != null && o.max != null) return o.min === o.max ? `₹${o.min}` : `₹${o.min}–${o.max}`
      if (o.min != null) return `from ₹${o.min}`
      return null
    }
    return null
  }
  return String(v)
}

export class Knowledge {
  readonly materials: Material[]
  readonly checked: string
  readonly curatedDocs: number
  private library: Bm25<KnowledgePassage>
  private curated: Bm25<KnowledgePassage>
  private byMaterial = new Map<string, KnowledgePassage[]>()
  private terms: { id: string; re: RegExp }[] = []

  constructor(root: string) {
    const raw = JSON.parse(readFileSync(join(root, 'data/materials.json'), 'utf8'))
    this.materials = raw.materials
    this.checked = raw.checked

    const lib: KnowledgePassage[] = []
    for (const m of this.materials) {
      const page = `/material/${m.id}`
      const base: Source = {
        kind: 'library',
        title: m.name,
        publisher: 'Fabrifind Material Library',
        date: this.checked,
        url: page,
      }
      const own: KnowledgePassage[] = []
      own.push({
        id: `${m.id}:overview`,
        heading: `${m.name} · overview`,
        text: `${m.name} (also called ${m.alsoCalled}). Family: ${m.family}. ${m.leadLine}`,
        source: { ...base, title: `${m.name} · overview` },
      })
      for (const [lens, fields] of Object.entries(m.lenses)) {
        if (!fields || !LENS_TITLES[lens]) continue
        const lines = Object.entries(fields)
          .map(([k, v]) => {
            const t = fieldText(v)
            return t && FIELD_LABELS[k] ? `${FIELD_LABELS[k]}: ${t}` : null
          })
          .filter(Boolean)
        if (!lines.length) continue
        own.push({
          id: `${m.id}:${lens}`,
          heading: `${m.name} · ${LENS_TITLES[lens]}`,
          text: `${m.name} ${LENS_TITLES[lens]}. ${lines.join('. ')}`,
          source: { ...base, title: `${m.name} · ${LENS_TITLES[lens]}` },
        })
      }
      if (m.sourcing.length) {
        own.push({
          id: `${m.id}:sellers`,
          heading: `${m.name} · sellers`,
          text:
            `${m.name} sellers and suppliers (India sourcing, where to buy): ` +
            m.sourcing
              .map((s) =>
                [
                  `${s.seller} (${s.where}): ${s.product}`,
                  s.gsm && `${s.gsm} gsm`,
                  s.width && `width ${s.width}`,
                  s.priceINRPerMetre && `₹${s.priceINRPerMetre}/m`,
                  s.smallestCut && /\w/.test(s.smallestCut) && `smallest cut ${s.smallestCut}`,
                  s.moq && `MOQ ${s.moq}`,
                  s.url && `listing ${s.url}`,
                  s.checked && `checked ${s.checked}`,
                ]
                  .filter(Boolean)
                  .join(', '),
              )
              .join(' | '),
          source: { ...base, title: `${m.name} · where to buy`, url: `${page}/sellers` },
        })
      }
      m.evidence.forEach((e, i) => {
        own.push({
          id: `${m.id}:evidence:${i}`,
          heading: `${m.name} · evidence (${e.status})`,
          text: `${m.name} evidence: ${e.claim}. Source: ${e.source} (${e.sourceType}). Fabrifind status: ${e.status}.`,
          source: {
            kind: 'library',
            title: e.claim,
            publisher: e.source,
            date: e.checked,
            url: e.url ?? page,
            status: e.status,
          },
        })
      })
      lib.push(...own)
      this.byMaterial.set(m.id, own)

      const names = [m.name, m.id.replace(/-/g, ' '), ...m.alsoCalled.split(/[;,/]/)]
        .flatMap((p) => [p, p.replace(/\(.*?\)/g, ''), ...(p.match(/\((.*?)\)/)?.slice(1) ?? [])])
        .map((p) => p.replace(/[™'"]/g, '').replace(/\bgeneric\b/i, '').trim().toLowerCase())
        .filter((p) => p.length > 2)
      for (const n of new Set(names)) this.terms.push({ id: m.id, re: new RegExp(`\\b${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i') })
    }
    this.library = new Bm25(lib)

    const curatedPath = join(root, 'data/curated/index.json')
    const docs: CuratedDoc[] = existsSync(curatedPath) ? JSON.parse(readFileSync(curatedPath, 'utf8')).documents ?? [] : []
    this.curatedDocs = docs.length
    this.curated = new Bm25(
      docs.flatMap((d) =>
        d.chunks.map((c, i) => ({
          id: `${d.id}#${i}`,
          heading: `${d.publisher}: ${d.title}`,
          text: `${d.title}. ${c}`,
          source: { kind: 'curated' as const, title: d.title, publisher: d.publisher, date: d.date, url: d.url },
        })),
      ),
    )
  }

  /** Materials named in a piece of text ("hemp", "Bemberg", "khadi"…). */
  mentioned(text: string): string[] {
    const ids = new Set(this.terms.filter((t) => t.re.test(text)).map((t) => t.id))
    // a bare "cotton" means both cottons in the library, unless one is named
    if (/\bcottons?\b/i.test(text) && !ids.has('organic-cotton') && !ids.has('handloom-cotton')) {
      for (const id of ['organic-cotton', 'handloom-cotton']) if (this.byMaterial.has(id)) ids.add(id)
    }
    return [...ids]
  }

  /**
   * Retrieval for one turn. The latest question carries the most weight; earlier
   * questions in the same conversation keep follow-ups ("would it work in humid
   * weather?") tied to the garment and fabric already under discussion.
   */
  retrieve(question: string, earlier: string[]) {
    const query = [
      { text: question, weight: 1 },
      ...earlier.slice(-3).reverse().map((t, i) => ({ text: t, weight: 0.6 - i * 0.15 })),
    ]
    const named = this.mentioned(question)
    const carried = named.length ? [] : earlier.slice(-3).reverse().map((t) => this.mentioned(t)).find((ids) => ids.length) ?? []
    const focus = [...named, ...carried].slice(0, 4)

    const picked = new Map<string, KnowledgePassage>()
    // the fabrics in focus come in whole (minus evidence, which competes on relevance below)
    for (const id of focus) for (const p of this.byMaterial.get(id) ?? []) if (!p.id.includes(':evidence:')) picked.set(p.id, p)
    for (const { p } of this.library.search(query, 14)) if (picked.size < 26) picked.set(p.id, p)

    const curated = this.curated.search(query, 6).filter((r) => r.score > 2.5).map((r) => r.p)
    return { library: [...picked.values()], curated, focus }
  }
}
