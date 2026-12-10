/**
 * Quote requests started from "ask for a quote" (demo: nothing leaves the browser).
 * Each opens a seller conversation in Messages, listed as "requested".
 */
export type QuoteRequest = { id: string; seller: string; materialId: string | null; sentAt: string; status: 'requested' }

const KEY = 'fabrifind-quote-requests'

export function readQuotes(): QuoteRequest[] {
  try {
    const v = JSON.parse(window.localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}

/** Adds a request for this seller and material unless there's one already; returns the full list. */
export function addQuote(seller: string, materialId: string | null): QuoteRequest[] {
  const list = readQuotes()
  if (list.some((q) => q.seller === seller && q.materialId === materialId)) return list
  const next = [{ id: `quote-${Date.now().toString(36)}`, seller, materialId, sentAt: new Date().toISOString(), status: 'requested' as const }, ...list]
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    /* storage off: it shows for this visit */
  }
  return next
}

