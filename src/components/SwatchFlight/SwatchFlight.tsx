import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { config } from '../../config'
import { heroPhotoUrl } from '../../fabric/texture'
import styles from './SwatchFlight.module.css'

/** each polaroid's starting tilt (degrees) and how far it peeks above the fold (px) */
const TILT = [-4, 3, -2, 4, -3, 2.5]
const PEEK = [118, 92, 132, 100, 124, 88]
const PEEK_MOBILE = [86, 104, 90]
/** each sets off a touch after the one before, so they don't move as one block */
const STAGGER = 0.035
/**
 * How softly the swatches follow the scroll: a critically damped follow, so they speed up and
 * slow down gradually and never overshoot. Higher = tighter. ~13 settles in about a third of a second.
 */
const FOLLOW = 13
/** the white polaroid border at the start (px) */
const BORDER = 7
/** the card photo's corners (SwatchCard .photo: 5px 5px 0 0) */
const RADIUS = 5

type Rect = { x: number; y: number; w: number; h: number }
type Plan = { from: Rect[]; to: Rect[]; end: number; mobile: boolean }

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
/** a gentle ease-out: quick to leave, slow and soft as it settles, no overshoot */
const ease = (v: number) => 1 - Math.pow(1 - v, 2.4)
/** progress for polaroid i of n, staggered */
const local = (p: number, i: number, n: number) => clamp01((p - i * STAGGER) / (1 - (n - 1) * STAGGER))

/**
 * Where a card's photo sits inside root, from layout alone, so a card that is
 * lifted by hover or mid-turn when we measure doesn't throw the landing off.
 */
function photoRect(img: Element, root: Element): Rect | null {
  const box = img.parentElement as HTMLElement | null
  const slot = img.closest('li')
  if (!box || !slot) return null
  // the slot (grid cell) is never transformed on the landing; inside it, add up the layout offsets
  // up to the card, which sits at the slot's top-left
  let x = 0
  let y = 0
  let el: HTMLElement = box
  for (;;) {
    const parent = el.offsetParent as HTMLElement | null
    if (!parent || parent === slot || !slot.contains(parent)) break
    x += el.offsetLeft + parent.clientLeft
    y += el.offsetTop + parent.clientTop
    el = parent
  }
  const s = slot.getBoundingClientRect()
  const r = root.getBoundingClientRect()
  const cs = getComputedStyle(box)
  return { x: s.left - r.left + x, y: s.top - r.top + y, w: parseFloat(cs.width), h: parseFloat(cs.height) }
}

/**
 * The six polaroids at the bottom of the landing's first screen. Scrolling
 * straightens them and carries each into its card's photo in the library
 * section below, and back again on the way up. The movement follows the
 * scroll but eases towards it each frame, so it glides instead of stepping.
 * Only transform and opacity change per frame; positions are measured once
 * and again on resize. Phones: three peek in and simply straighten and fade.
 */
export function SwatchFlight({
  wrap,
  hero,
  board,
}: {
  wrap: RefObject<HTMLDivElement>
  hero: RefObject<HTMLElement>
  board: RefObject<HTMLDivElement>
}) {
  const ids = config.landingMaterials
  const [plan, setPlan] = useState<Plan | null>(null)
  const planRef = useRef<Plan | null>(null)
  const figs = useRef<(HTMLElement | null)[]>([])
  const photos = useRef<(HTMLElement | null)[]>([])
  const shadows = useRef<(HTMLElement | null)[]>([])
  const landed = useRef<boolean[]>([])
  const anim = useRef({ cur: -1, vel: 0, last: 0, raf: 0 })

  const measure = useCallback(() => {
    const root = wrap.current
    const h = hero.current
    const b = board.current
    if (!root || !h || !b) return
    const mobile = window.innerWidth < 720
    const vw = root.clientWidth
    const rb = root.getBoundingClientRect()
    const hb = h.getBoundingClientRect()
    const count = mobile ? 3 : ids.length
    const imgs = [...b.querySelectorAll('li article img')].slice(0, count)
    const to = imgs.map((img) => photoRect(img, root)).filter((r): r is Rect => !!r)
    if (!mobile && to.length < count) return
    const w = mobile ? Math.min(118, vw / 3.4) : Math.min(150, (vw - 120) / 7)
    // same shape as the card photo, so it only has to grow, not stretch
    const aspect = !mobile && to[0] ? to[0].h / to[0].w : 1.04
    const step = mobile ? vw / 3.1 : Math.min(186, (vw - 80) / 6)
    const bottom = hb.bottom - rb.top
    const from = Array.from({ length: count }, (_, i) => ({
      x: vw / 2 + (i - (count - 1) / 2) * step - w / 2,
      y: bottom - (mobile ? PEEK_MOBILE[i] : PEEK[i]),
      w,
      h: w * aspect,
    }))
    // done once the cards' photos sit a third of the way down the screen
    const firstCard = to[0]?.y ?? bottom
    const end = mobile ? 220 : Math.max(200, firstCard - window.innerHeight * 0.32)
    const next = { from, to: mobile ? [] : to, end, mobile }
    planRef.current = next
    setPlan((old) => (old && JSON.stringify(old) === JSON.stringify(next) ? old : next))
  }, [wrap, hero, board, ids.length])

  /** draw every polaroid at overall progress p (0 = scattered, 1 = all in their cards) */
  const apply = useCallback(
    (p: number) => {
      const pl = planRef.current
      const b = board.current
      if (!pl) return
      const n = pl.from.length
      // the card slots only (cards have lists of their own inside)
      const slots = b ? [...b.querySelectorAll('li > article')].map((el) => el.parentElement as HTMLElement) : []
      for (let i = 0; i < n; i++) {
        const fig = figs.current[i]
        const photo = photos.current[i]
        const shadow = shadows.current[i]
        if (!fig || !photo || !shadow) continue
        const from = pl.from[i]
        const end = pl.mobile ? { ...from, y: from.y + 30 } : pl.to[i]
        const v = local(p, i, n)
        const t = ease(v)
        // the element is laid out at its landing size; scale brings it down to the polaroid
        const w = lerp(from.w, end.w, t)
        const s = w / end.w
        const x = lerp(from.x, end.x, t)
        const y = lerp(from.y, end.y, t)
        const rot = lerp(TILT[i], 0, t)
        fig.style.transform =
          `translate3d(${x + w / 2}px, ${y + (end.h * s) / 2}px, 0) rotate(${rot}deg) ` +
          `scale(${s}) translate(${-end.w / 2}px, ${-end.h / 2}px)`
        // the white border shrinks to nothing as it lands: the photo inside scales up to fill it
        const border = lerp(BORDER, 0, t)
        photo.style.transform = `scale(${1 - (2 * border) / w})`
        // its shadow lifts away over the last stretch, so it sits flat on the card
        shadow.style.opacity = String(clamp01((1 - t) / 0.3))

        if (pl.mobile) {
          fig.style.opacity = String(1 - v)
          continue
        }
        // hand over to the card's own photo the moment it lands, and take it back as it lifts off
        const isLanded = v >= 1
        fig.style.opacity = isLanded ? '0' : '1'
        if (landed.current[i] !== isLanded) {
          landed.current[i] = isLanded
          b?.style.setProperty(`--landed-${i}`, isLanded ? '1' : '0')
          const slot = slots[i]
          if (slot) {
            slot.dataset.swatch = isLanded ? 'landed' : 'flying'
            if (isLanded) slot.dispatchEvent(new Event('swatchlanded'))
          }
        }
      }
    },
    [board],
  )

  const target = () => {
    const pl = planRef.current
    return pl ? clamp01(window.scrollY / pl.end) : 0
  }

  // one frame of easing towards the scroll position; stops by itself once it has caught up
  const frame = useCallback(
    (now: number) => {
      const a = anim.current
      const dt = Math.min(0.064, Math.max(0, (now - a.last) / 1000))
      a.last = now
      const goal = target()
      // a few small steps per frame keep it steady at any frame rate
      const n = Math.ceil(dt / 0.008)
      for (let k = 0; k < n; k++) {
        const h = dt / n
        const before = goal - a.cur
        a.vel += (FOLLOW * FOLLOW * before - 2 * FOLLOW * a.vel) * h
        a.cur += a.vel * h
        // never pass the scroll position: no bounce
        if ((goal - a.cur) * before <= 0) {
          a.cur = goal
          a.vel = 0
        }
      }
      if (Math.abs(goal - a.cur) < 0.0005 && Math.abs(a.vel) < 0.01) {
        a.cur = goal
        a.vel = 0
      }
      apply(a.cur)
      a.raf = a.cur === goal ? 0 : requestAnimationFrame(frame)
    },
    [apply],
  )

  const kick = useCallback(() => {
    const a = anim.current
    if (a.raf) return
    a.last = performance.now()
    a.vel = 0
    a.raf = requestAnimationFrame(frame)
  }, [frame])

  useLayoutEffect(() => {
    measure()
    const ro = new ResizeObserver(measure)
    if (wrap.current) ro.observe(wrap.current)
    window.addEventListener('resize', measure)
    document.fonts?.ready.then(measure).catch(() => {})
    // photos load late and shift the cards: measure again once they have
    const t = window.setTimeout(measure, 600)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', measure)
      clearTimeout(t)
    }
  }, [measure, wrap])

  // after every (re)measure: redraw where things are now, without animating
  useLayoutEffect(() => {
    if (!plan) return
    const a = anim.current
    // first draw (or back on the page mid-scroll): start where the scroll already is
    if (a.cur < 0) {
      a.cur = target()
      a.vel = 0
    }
    landed.current = []
    // phones: nothing lands, so every card shows its own photo (and any desktop hand-over state goes)
    const el = board.current
    if (plan.mobile && el) {
      for (let i = 0; i < 6; i++) el.style.removeProperty(`--landed-${i}`)
      el.querySelectorAll<HTMLElement>('li[data-swatch]').forEach((li) => delete li.dataset.swatch)
    }
    apply(a.cur)
    kick()
  }, [plan, apply, kick])

  useEffect(() => {
    window.addEventListener('scroll', kick, { passive: true })
    const a = anim.current
    const el = board.current
    return () => {
      window.removeEventListener('scroll', kick)
      cancelAnimationFrame(a.raf)
      a.raf = 0
      if (el) {
        for (let i = 0; i < 6; i++) el.style.removeProperty(`--landed-${i}`)
        el.querySelectorAll<HTMLElement>('li[data-swatch]').forEach((li) => delete li.dataset.swatch)
      }
    }
  }, [kick, board])

  if (!plan) return null
  return (
    <div className={styles.layer} aria-hidden="true">
      {plan.from.map((from, i) => {
        const size = plan.mobile ? from : plan.to[i]
        // the card photo's rounded top corners (phones: they never land, so they stay square)
        const radius = plan.mobile ? 0 : `${RADIUS}px ${RADIUS}px 0 0`
        return (
          <figure
            key={ids[i]}
            ref={(el) => (figs.current[i] = el)}
            className={styles.polaroid}
            style={{ width: size.w, height: size.h, borderRadius: radius }}
          >
            <span
              ref={(el) => (shadows.current[i] = el)}
              className={styles.shadow}
              style={{ borderRadius: radius }}
            />
            <span
              ref={(el) => (photos.current[i] = el)}
              className={styles.photo}
              style={{ borderRadius: radius }}
            >
              <img src={heroPhotoUrl(ids[i])} alt="" draggable={false} />
            </span>
          </figure>
        )
      })}
    </div>
  )
}
