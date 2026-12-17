/*
 * ─────────────────────────── EXAMPLE USER ───────────────────────────
 * The demo account, Dhvani Patel. There is no real login: the site is
 * "signed in" as this person until someone clicks Sign out.
 *
 * Edits made on /profile are saved in the browser (localStorage, key
 * "fabrifind-me") on top of these defaults; "Clear demo data" goes back to them.
 *
 * PLACEHOLDERS to fill in:
 *   city       e.g. 'Mumbai'          (left empty: the profile line just leaves it out)
 *   portfolio  e.g. 'https://…'       (left empty: no link is shown)
 *   email      the example address shown read-only in Settings
 * ─────────────────────────────────────────────────────────────────────
 */

import type { Chapter } from '../projects/store'
import type { SentRequest } from '../saved/SavedContext'
import type { Post, Reply } from '../community/seed'
import { byId } from './materials'

export const DEMO_PROFILE = {
  name: 'Dhvani Patel',
  /** 'student' = Design student; 'designer' or 'brand' = Brand or designer */
  role: 'student' as const,
  /** shown before "student" on the profile: "Fashion design student" */
  discipline: 'Fashion design',
  /** college (students) or brand name (brands and designers) */
  org: 'NIFT',
  city: '', // PLACEHOLDER: [CITY]
  bio: 'Fashion design student exploring sustainable Indian materials for a summer collection.',
  portfolio: '', // PLACEHOLDER: [PORTFOLIO LINK], e.g. 'https://behance.net/…'
  email: 'dhvani.patel@example.com', // PLACEHOLDER: [DEMO EMAIL]
}

/* ─────────────────────────── example activity ───────────────────────────
 * Added once to an empty browser so the profile has something to show.
 * "Clear demo data" removes it; it comes back on the next visit.
 */

const DAY = 86_400_000
const daysAgo = (d: number) => new Date(Date.now() - d * DAY).toISOString()

/** My projects: three chapters, each with a few materials. */
export function demoChapters(): Chapter[] {
  const list: { name: string; brief: string; cover: Chapter['cover']; days: number; materials: string[] }[] = [
    {
      name: 'Summer jury collection',
      brief: 'Five breathable looks for the final jury, under ₹400 a metre.',
      cover: 'rose',
      days: 3,
      materials: ['linen', 'tencel', 'handloom-cotton'],
    },
    {
      name: 'Natural dye study',
      brief: 'How plant-based fibres take madder and indigo.',
      cover: 'sage',
      days: 12,
      materials: ['eri-silk', 'banana'],
    },
    { name: 'Portfolio piece', brief: 'One draped dress that shows the fabric.', cover: 'cream', days: 26, materials: ['lotus'] },
  ]
  return list.map((c, i) => ({
    id: `demo-ch-${i + 1}`,
    number: list.length - i,
    name: c.name,
    brief: c.brief,
    feel: '',
    cover: c.cover,
    createdAt: daysAgo(c.days),
    items: c.materials
      .filter((id) => byId(id))
      .map((id, j) => ({ id: `demo-item-${i}-${j}`, type: 'material' as const, materialId: id, savedAt: daysAgo(c.days) })),
    positions: {},
  }))
}

/** Example sample requests are always shown as sent this many days before today. */
export const DEMO_REQUEST_DAYS = 3
/** True for the example requests ("demo-req-1" …), whose date follows today. */
export const isDemoRequest = (id: string) => id.startsWith('demo-req-')
export const demoRequestDate = () => daysAgo(DEMO_REQUEST_DAYS)

/** The step each example request shows: Tencel out for delivery, linen packed, eri silk delivered. */
const DEMO_STEPS: Record<string, number> = { 'demo-req-1': 4, 'demo-req-2': 2, 'demo-req-3': 5 }
export const demoStepOf = (id: string) => DEMO_STEPS[id] ?? 1

/** Sample requests: one out for delivery, one cut and packed, one delivered (see DEMO_STEPS). */
export function demoSamples(): SentRequest[] {
  const list: { materialId: string; status: SentRequest['status']; days: number }[] = [
    { materialId: 'tencel', status: 'requested', days: DEMO_REQUEST_DAYS },
    { materialId: 'linen', status: 'posted', days: DEMO_REQUEST_DAYS },
    { materialId: 'eri-silk', status: 'arrived', days: DEMO_REQUEST_DAYS },
  ]
  return list.flatMap((r, i) => {
    const seller = byId(r.materialId)?.sourcing[0]
    if (!seller) return []
    return [
      {
        id: `demo-req-${i + 1}`,
        sentAt: daysAgo(r.days),
        status: r.status,
        items: [{ materialId: r.materialId, seller: seller.seller, product: seller.product, qty: 0.5 }],
        deliverTo: DEMO_PROFILE.name,
        note: '',
      },
    ]
  })
}

const HOUR = 3_600_000
const author = () => ({ name: DEMO_PROFILE.name, role: DEMO_PROFILE.role, city: DEMO_PROFILE.city })

/** Community: two posts and one reply by Dhvani. */
export function demoCommunity(): { posts: (Post & { author: ReturnType<typeof author> })[]; replies: (Reply & { author: ReturnType<typeof author> })[] } {
  return {
    posts: [
      {
        id: 'demo-post-1',
        circle: 'student',
        type: 'question',
        authorId: 'me',
        at: Date.now() - 20 * HOUR,
        title: 'Linen or Tencel for a summer jury dress?',
        text: 'I need something breathable that still drapes well, under ₹400 a metre. Which one would you pick, and why?',
        materials: ['linen', 'tencel'],
        useful: 6,
        author: author(),
      },
      {
        id: 'demo-post-2',
        circle: 'materials',
        type: 'swatch',
        authorId: 'me',
        at: Date.now() - 5 * 24 * HOUR,
        title: 'Eri silk swatch after one cold wash',
        text: 'Barely any shrinkage and it got softer. Pressing on low heat with a cloth worked best.',
        materials: ['eri-silk'],
        useful: 11,
        author: author(),
      },
    ],
    replies: [
      {
        id: 'demo-reply-1',
        postId: 'eri-silk-puckering',
        parentId: null,
        authorId: 'me',
        at: Date.now() - 2 * 24 * HOUR,
        text: 'A walking foot and tissue paper under the seam stopped the puckering for me.',
        useful: 3,
        author: author(),
      },
    ],
  }
}
