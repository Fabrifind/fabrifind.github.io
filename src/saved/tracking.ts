import { useEffect, useState } from 'react'

/**
 * Prototype sample tracking. There is no courier feed: each request gets a timeline
 * worked out from the moment it was requested, saved with it so a refresh keeps it.
 * Future steps are estimates and are labelled that way wherever they show.
 */

export const STEPS = [
  { id: 'requested', label: 'Requested', note: 'Your request is with the seller' },
  { id: 'confirmed', label: 'Confirmed', note: 'The seller has your request' },
  { id: 'packed', label: 'Cut and packed', note: 'Your sample is cut and packed' },
  { id: 'shipped', label: 'On the way', note: 'Handed to the courier' },
  { id: 'out', label: 'Out for delivery', note: 'With the delivery person today' },
  { id: 'delivered', label: 'Delivered', note: 'Your sample has arrived' },
] as const

export type StepId = (typeof STEPS)[number]['id']
export const LAST = STEPS.length - 1
export const PROTOTYPE_NOTE = 'Prototype tracking, not live courier updates'

const SEC = 1000
const HOUR = 3600 * SEC
const DAY = 24 * HOUR

/** A day at a set hour, `days` after `from`. */
function at(from: Date, days: number, hour: number, min = 0) {
  const d = new Date(from)
  d.setDate(d.getDate() + days)
  d.setHours(hour, min, 0, 0)
  return d
}

/** The timeline for a request made at `sentAt`: confirmed after about 12 seconds, delivered on the fourth day. */
export function planTimes(sentAt: string): string[] {
  const t = new Date(sentAt)
  const confirmed = new Date(t.getTime() + 12 * SEC)
  const packed = at(t, 1, 11)
  const shipped = at(t, 2, 15)
  const out = at(t, 4, 9, 30)
  const delivered = at(t, 4, 16)
  return [t, confirmed, packed, shipped, out, delivered].map((d) => d.toISOString())
}

/** An example request's timeline, so it sits on `step` now: earlier steps spread over the past days, later ones ahead. */
export function exampleTimes(step: number, sentAt: string, now = Date.now()): string[] {
  const start = new Date(sentAt).getTime()
  return STEPS.map((_, i) => {
    if (i === 0) return new Date(start).toISOString()
    // a delivered example arrived the day before; the others reached their step a couple of hours ago
    const reached = now - (step === LAST ? 20 * HOUR : 2 * HOUR)
    if (i <= step) return new Date(start + ((reached - start) * i) / Math.max(1, step)).toISOString()
    return new Date(now + (i - step) * (step >= 3 ? 5 * HOUR : DAY)).toISOString()
  })
}

/** How far along a timeline is at `now`. */
export function trackAt(times: string[], now: number) {
  let index = 0
  times.forEach((t, i) => {
    if (new Date(t).getTime() <= now) index = i
  })
  return {
    index,
    step: STEPS[index],
    delivered: index === LAST,
    /** 0–1 along the line */
    progress: index / LAST,
    expected: times[LAST],
    /** when the next step is due, or null once delivered */
    next: index < LAST ? times[index + 1] : null,
  }
}
export type TrackNow = ReturnType<typeof trackAt>

/** Moves a timeline on by one step, now; later steps keep their spacing. */
export function advanceTimes(times: string[], now = Date.now()): string[] {
  const { index } = trackAt(times, now)
  if (index >= LAST) return times
  const shift = now - new Date(times[index + 1]).getTime()
  return times.map((t, i) => (i <= index ? t : new Date(new Date(t).getTime() + shift).toISOString()))
}

/* ─────────────────────────── words ─────────────────────────── */

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString()

/** "today", "tomorrow", "Thu 18 Dec" */
export function dayWord(iso: string, now = Date.now()) {
  const d = new Date(iso)
  const today = new Date(now)
  if (sameDay(d, today)) return 'today'
  const tmr = new Date(now + DAY)
  if (sameDay(d, tmr)) return 'tomorrow'
  const yest = new Date(now - DAY)
  if (sameDay(d, yest)) return 'yesterday'
  return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
}

/** "Thu 18 Dec, 4 pm" */
export function whenText(iso: string) {
  const d = new Date(iso)
  return `${d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}, ${d
    .toLocaleTimeString('en-GB', { hour: 'numeric', minute: d.getMinutes() ? '2-digit' : undefined, hour12: true })
    .replace(':00', '')}`
}

/** "Expected today (estimated)", "Delivered Tue 16 Dec" */
export function expectedText(t: TrackNow, now = Date.now()) {
  if (t.delivered) return `Delivered ${dayWord(t.expected, now)}`
  return `Expected ${dayWord(t.expected, now)} (estimated)`
}

/* ─────────────────────────── the clock and the demo button ─────────────────────────── */

/** The current time, ticking every `ms` while mounted: steps move on by themselves. */
export function useNow(ms = 1000) {
  const [, setTick] = useState(0)
  useEffect(() => {
    const id = window.setInterval(() => setTick((n) => n + 1), ms)
    return () => window.clearInterval(id)
  }, [ms])
  // read at render, so a change made just now (the demo button) shows at once
  return Date.now()
}

const DEMO_KEY = 'fabrifind.demo'

/**
 * Opening the site with ?demo=1 shows a "Next step (demo)" button on tracking;
 * ?demo=0 hides it again. Remembered in this browser.
 */
export function readDemoParam() {
  try {
    const q = new URLSearchParams(window.location.search || window.location.hash.split('?')[1] || '')
    const v = q.get('demo')
    if (v === '1') localStorage.setItem(DEMO_KEY, '1')
    else if (v === '0') localStorage.removeItem(DEMO_KEY)
  } catch {
    /* storage off: the button stays hidden */
  }
}
export function demoControls() {
  try {
    return localStorage.getItem(DEMO_KEY) === '1'
  } catch {
    return false
  }
}
