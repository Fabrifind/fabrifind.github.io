import { useSyncExternalStore } from 'react'
import type { Seller } from '../data/materials'
import { fabricDataUri, heroPhotoUrl } from '../fabric/texture'
import { cutMetres, packMetres, sellerName } from '../material/profile'

/**
 * What the sample bag can say about one seller listing, from the listing data only.
 * Anything the data doesn't hold is null, and the page shows "Seller will confirm".
 */
export const CONFIRM = 'Seller will confirm'

/** Marketplace names in `where` that are not a city ("Mumbai · IndiaMART" → Mumbai; "IndiaMART" → none). */
const NOT_A_CITY = /^(indiamart|online)$/i

export function sellerCity(s: Seller | undefined): string | null {
  const first = s?.where?.split('·')[0]?.trim()
  return first && !NOT_A_CITY.test(first) ? first : null
}

/** Sample length in metres: a fixed pack, or the smallest cut when it is a number. */
export function sampleMetres(s: Seller | undefined): number | null {
  if (!s) return null
  return packMetres(s) ?? cutMetres(s)
}

const m = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(1)} m`

/** "0.5 m sample", "10 m pack", or null. */
export function sampleSize(s: Seller | undefined): string | null {
  if (!s) return null
  const pack = packMetres(s)
  if (pack) return `${m(pack)} pack`
  const cut = cutMetres(s)
  return cut ? `${m(cut)} sample` : null
}

/** Price of the sample: price per metre × sample metres, when both are listed. */
export function samplePrice(s: Seller | undefined): number | null {
  const metres = sampleMetres(s)
  return s?.priceINRPerMetre != null && metres != null ? s.priceINRPerMetre * metres : null
}

export const sellerLabel = (s: Seller) => sellerName(s.seller)

/* ─────────────────────────── the swatch that flies into the bag ─────────────────────────── */

const FLIGHT_MS = 500
let flying = 0
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((l) => l())
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

/** How many swatches are on their way to the bag: the header holds its count back until they land. */
export const useFlying = () => useSyncExternalStore(subscribe, () => flying, () => 0)

function visible(selector: string): HTMLElement | null {
  for (const el of document.querySelectorAll<HTMLElement>(selector)) {
    const r = el.getBoundingClientRect()
    if (r.width > 0 && r.height > 0) return el
  }
  return null
}

/**
 * A small copy of the swatch moves from `from` into the header bag icon (or the phone
 * menu button) in about half a second. With reduced motion on, nothing moves.
 */
export function flyToBag(from: Element | null | undefined, materialId: string) {
  if (!from || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const target = visible('[data-bag-target]') ?? visible('[data-menu-target]')
  if (!target) return

  const a = from.getBoundingClientRect()
  const b = target.getBoundingClientRect()
  const size = 46
  const x0 = a.left + a.width / 2 - size / 2
  const y0 = a.top + a.height / 2 - size / 2
  const dx = b.left + b.width / 2 - size / 2 - x0
  const dy = b.top + b.height / 2 - size / 2 - y0

  const el = document.createElement('div')
  el.setAttribute('aria-hidden', 'true')
  el.className = 'bag-flight'
  Object.assign(el.style, { left: `${x0}px`, top: `${y0}px`, width: `${size}px`, height: `${size}px` })
  const img = document.createElement('img')
  img.alt = ''
  img.src = heroPhotoUrl(materialId)
  img.onerror = () => {
    img.onerror = null
    img.src = fabricDataUri(materialId)
  }
  el.appendChild(img)
  document.body.appendChild(el)

  flying++
  notify()
  // a gentle arc: up a little first, then down into the icon
  const lift = Math.min(60, Math.abs(dy) * 0.25)
  const anim = el.animate(
    [
      { transform: 'translate(0, 0) scale(1) rotate(0deg)', opacity: 1 },
      { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - lift}px) scale(0.8) rotate(-8deg)`, opacity: 1, offset: 0.5 },
      { transform: `translate(${dx}px, ${dy}px) scale(0.3) rotate(-14deg)`, opacity: 0.6 },
    ],
    { duration: FLIGHT_MS, easing: 'cubic-bezier(0.5, 0, 0.3, 1)', fill: 'forwards' },
  )
  let done = false
  const land = () => {
    if (done) return
    done = true
    el.remove()
    flying = Math.max(0, flying - 1)
    notify()
    target.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.15)' }, { transform: 'scale(1)' }], {
      duration: 260,
      easing: 'ease-out',
    })
  }
  anim.onfinish = land
  anim.oncancel = land
  // never leave the count held back
  window.setTimeout(land, FLIGHT_MS + 300)
}
