import { config } from '../config'
import { PRIORITY_KEYS, type Priorities } from '../ranking'
import type { Mode } from '../config/modes'

// Everything Results needs lives in the URL, so a results page can be shared:
//   q          the typed search
//   type, feel, priority   guided-mode answers
//   s, a, sm, d            priorities (only when they differ from the mode's defaults)
//   mode       student | brand
//   x          interpretation tags the person removed (comma separated)
//   photo=1    came from a photo search (the photo itself stays in this tab)

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

export function readPriorities(params: URLSearchParams, fallback: Priorities): Priorities {
  const p = { ...fallback }
  let any = false
  for (const [k, key] of Object.entries(PRIORITY_KEYS) as [keyof Priorities, string][]) {
    const raw = params.get(key)
    if (raw == null || raw === '' || Number.isNaN(Number(raw))) continue
    any = true
    p[k] = k === 'drape' && config.drapeMode === 'twoEnded' ? clamp(+raw, -100, 100) : clamp(+raw, 0, 100)
  }
  // a guided "what matters most" answer leans on that slider, unless the link already says otherwise
  if (!any) {
    const pr = params.get('priority')
    if (pr === 'sustainable') p.sustainability = 90
    if (pr === 'affordable') p.affordability = 90
  }
  return p
}

export function writePriorities(params: URLSearchParams, p: Priorities, defaults: Priorities) {
  for (const [k, key] of Object.entries(PRIORITY_KEYS) as [keyof Priorities, string][]) {
    if (Math.round(p[k]) === Math.round(defaults[k])) params.delete(key)
    else params.set(key, String(Math.round(p[k])))
  }
  return params
}

/** Build a /discover link from a search plus the current mode and priorities. */
export function discoverHref(
  search: Record<string, string | undefined>,
  p: Priorities,
  defaults: Priorities,
  mode: Mode,
) {
  const params = new URLSearchParams()
  Object.entries(search).forEach(([k, v]) => v && params.set(k, v))
  params.set('mode', mode)
  writePriorities(params, p, defaults)
  const qs = params.toString()
  return `/discover${qs ? `?${qs}` : ''}`
}

/* ─────────────── the reference photo, kept for this tab only ─────────────── */

const PHOTO_KEY = 'mf-photo'

/** Shrink the photo and keep it in session storage so it survives a reload. */
export async function keepPhoto(src: string) {
  let keep = src
  try {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.src = src
    await img.decode()
    const k = Math.min(1, 520 / Math.max(img.naturalWidth, img.naturalHeight))
    const c = document.createElement('canvas')
    c.width = Math.round(img.naturalWidth * k)
    c.height = Math.round(img.naturalHeight * k)
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
    keep = c.toDataURL('image/jpeg', 0.82)
  } catch {
    /* a linked photo that won't let us read it: keep the link itself */
  }
  try {
    window.sessionStorage.setItem(PHOTO_KEY, keep)
  } catch {
    /* too big or storage off: Results shows the note without the photo */
  }
  return keep
}

export function readPhoto() {
  try {
    return window.sessionStorage.getItem(PHOTO_KEY)
  } catch {
    return null
  }
}
