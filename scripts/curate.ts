/**
 * Builds Ask Fabrifind's curated research index: data/curated/index.json.
 *
 *   npm run curate
 *
 * Reads every evidence URL already cited in data/materials.json, plus any
 * extra sources listed in data/curated/sources.json, fetches each page,
 * keeps its readable text in passages, and records title, publisher and date.
 * Pages that refuse automated access, or aren't HTML (PDFs), are reported and
 * skipped, never guessed at. Re-run it whenever you add sources.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'

type Entry = { url: string; title?: string; publisher?: string; date?: string; note?: string }

const root = new URL('..', import.meta.url)
const materials = JSON.parse(readFileSync(new URL('data/materials.json', root), 'utf8')).materials as {
  evidence: { url: string | null; source: string }[]
}[]
const extraPath = new URL('data/curated/sources.json', root)
const extra: Entry[] = existsSync(extraPath) ? JSON.parse(readFileSync(extraPath, 'utf8')).sources ?? [] : []

const entries = new Map<string, Entry>()
for (const m of materials) for (const e of m.evidence) if (e.url) entries.set(e.url, { url: e.url, publisher: e.source.split(/\s[–-]\s/)[0] })
for (const e of extra) entries.set(e.url, { ...entries.get(e.url), ...e })

const decode = (s: string) =>
  s
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;|&rsquo;|&lsquo;/g, "'")
    .replace(/&ldquo;|&rdquo;/g, '"')
    .replace(/&ndash;/g, '–')
    .replace(/&mdash;/g, '—')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))

const meta = (html: string, ...names: string[]) => {
  for (const n of names) {
    const m =
      html.match(new RegExp(`<meta[^>]+(?:property|name|itemprop)=["']${n}["'][^>]*content=["']([^"']+)`, 'i')) ??
      html.match(new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name|itemprop)=["']${n}["']`, 'i'))
    if (m) return decode(m[1]).trim()
  }
  return null
}

function readable(html: string) {
  const body = (html.match(/<article[\s\S]*?<\/article>/i)?.[0] ?? html.match(/<main[\s\S]*?<\/main>/i)?.[0] ?? html)
    .replace(/<(script|style|noscript|svg|nav|header|footer|form|aside|iframe)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<\/(p|div|li|h[1-6]|tr|section|br)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
  return decode(body)
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim())
    // drop menus, buttons and other short scraps
    .filter((l) => l.length > 60)
    .join('\n')
}

function chunk(text: string, size = 900, overlap = 120) {
  const out: string[] = []
  let i = 0
  while (i < text.length && out.length < 40) {
    let end = Math.min(text.length, i + size)
    if (end < text.length) {
      const stop = text.lastIndexOf('. ', end)
      if (stop > i + size * 0.5) end = stop + 1
    }
    out.push(text.slice(i, end).replace(/\s+/g, ' ').trim())
    if (end >= text.length) break
    i = end - overlap
  }
  return out.filter((c) => c.length > 80)
}

const documents: unknown[] = []
const skipped: { url: string; reason: string }[] = []

for (const e of entries.values()) {
  try {
    const res = await fetch(e.url, {
      redirect: 'follow',
      signal: AbortSignal.timeout(20000),
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; FabrifindCurator/1.0)', Accept: 'text/html,application/xhtml+xml' },
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const type = res.headers.get('content-type') ?? ''
    if (!type.includes('html')) throw new Error(`not HTML (${type.split(';')[0] || 'unknown'})`)
    const html = await res.text()
    const text = readable(html)
    const chunks = chunk(text)
    if (chunks.length === 0) throw new Error('no readable text')
    const title = e.title ?? meta(html, 'og:title', 'citation_title', 'twitter:title') ?? decode(html.match(/<title[^>]*>([^<]*)/i)?.[1] ?? '').trim()
    const publisher = e.publisher ?? meta(html, 'og:site_name', 'citation_publisher', 'citation_journal_title') ?? new URL(e.url).hostname
    const date =
      e.date ??
      meta(html, 'article:published_time', 'citation_publication_date', 'citation_date', 'datePublished', 'date', 'dc.date')?.slice(0, 10) ??
      null
    documents.push({
      id: createHash('sha1').update(e.url).digest('hex').slice(0, 10),
      url: res.url || e.url,
      title: title || e.url,
      publisher,
      date,
      fetched: new Date().toISOString().slice(0, 10),
      chunks,
    })
    console.log(`✓ ${title.slice(0, 70)}  (${chunks.length} passages)`)
  } catch (err) {
    skipped.push({ url: e.url, reason: (err as Error).message })
    console.log(`✗ ${e.url}  ${(err as Error).message}`)
  }
}

writeFileSync(
  new URL('data/curated/index.json', root),
  JSON.stringify({ built: new Date().toISOString(), documents, skipped }, null, 1),
)
console.log(`\n${documents.length} indexed, ${skipped.length} skipped → data/curated/index.json`)
