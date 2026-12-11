import { useCallback, useEffect, useLayoutEffect, useState, type RefObject } from 'react'
import { motion, useMotionValueEvent, useScroll, useTransform, type MotionValue } from 'framer-motion'
import { config } from '../../config'
import { heroPhotoUrl } from '../../fabric/texture'
import styles from './SwatchFlight.module.css'

/** each polaroid's starting tilt (degrees) and how far it peeks above the fold (px) */
const TILT = [-4, 3, -2, 4, -3, 2.5]
const PEEK = [118, 92, 132, 100, 124, 88]
const PEEK_MOBILE = [86, 104, 90]
/** each lands a little after the one before */
const STAGGER = 0.05

type Rect = { x: number; y: number; w: number; h: number }
type Plan = { from: Rect[]; to: Rect[]; end: number; mobile: boolean }

const rel = (el: Element, root: Element): Rect => {
  const a = el.getBoundingClientRect()
  const b = root.getBoundingClientRect()
  return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height }
}

/**
 * The six polaroids at the bottom of the landing's first screen. Scrolling
 * straightens them and carries each into its card's photo in the library
 * section below, and back again on the way up (scroll-linked, framer-motion).
 * Phones: three peek in and simply straighten and fade.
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

  const measure = useCallback(() => {
    const root = wrap.current
    const h = hero.current
    const b = board.current
    if (!root || !h || !b) return
    const mobile = window.innerWidth < 720
    const vw = root.clientWidth
    const heroBox = rel(h, root)
    const count = mobile ? 3 : ids.length
    const w = mobile ? Math.min(118, vw / 3.4) : Math.min(150, (vw - 120) / 7)
    const step = mobile ? vw / 3.1 : Math.min(186, (vw - 80) / 6)
    const bottom = heroBox.y + heroBox.h
    const from = Array.from({ length: count }, (_, i) => ({
      x: vw / 2 + (i - (count - 1) / 2) * step - w / 2,
      y: bottom - (mobile ? PEEK_MOBILE[i] : PEEK[i]),
      w,
      h: w * 1.04,
    }))
    const imgs = [...b.querySelectorAll('li article img')].slice(0, count)
    const to = imgs.map((img) => rel(img.parentElement ?? img, root))
    // done once the cards' photos sit a third of the way down the screen
    const firstCard = to[0]?.y ?? bottom
    const end = Math.max(200, firstCard - window.innerHeight * 0.32)
    setPlan({ from, to, end, mobile })
  }, [wrap, hero, board, ids.length])

  useLayoutEffect(() => {
    measure()
    const ro = new ResizeObserver(measure)
    if (wrap.current) ro.observe(wrap.current)
    window.addEventListener('resize', measure)
    document.fonts?.ready.then(measure).catch(() => {})
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [measure, wrap])

  // photos load late and shift the cards: measure again once they have
  useEffect(() => {
    const t = window.setTimeout(measure, 600)
    return () => clearTimeout(t)
  }, [measure])

  const { scrollY } = useScroll()
  const progress = useTransform(scrollY, (y) => (plan ? Math.min(1, Math.max(0, y / (plan.mobile ? 220 : plan.end))) : 0))

  // each card's own photo shows once its polaroid has landed
  useMotionValueEvent(progress, 'change', (p) => {
    const el = board.current
    if (!el || !plan || plan.mobile) return
    plan.to.forEach((_, i) => el.style.setProperty(`--landed-${i}`, local(p, i) >= 0.995 ? '1' : '0'))
  })
  useEffect(() => {
    const el = board.current
    if (!el || !plan) return
    const p = progress.get()
    plan.to.forEach((_, i) =>
      el.style.setProperty(`--landed-${i}`, plan.mobile || local(p, i) >= 0.995 ? '1' : '0'),
    )
    return () => plan.to.forEach((_, i) => el.style.removeProperty(`--landed-${i}`))
  }, [plan, board, progress])

  if (!plan) return null
  return (
    <div className={styles.layer} aria-hidden="true">
      {plan.from.map((from, i) => (
        <Polaroid
          key={ids[i]}
          id={ids[i]}
          i={i}
          from={from}
          to={plan.mobile ? undefined : plan.to[i]}
          progress={progress}
        />
      ))}
    </div>
  )
}

/** progress for polaroid i, staggered so they land one after another */
const local = (p: number, i: number) => Math.min(1, Math.max(0, (p - i * STAGGER) / (1 - 5 * STAGGER)))

function Polaroid({
  id,
  i,
  from,
  to,
  progress,
}: {
  id: string
  i: number
  from: Rect
  to?: Rect
  progress: MotionValue<number>
}) {
  const t = useTransform(progress, (p) => {
    const v = local(p, i)
    // ease in and out, so the photos lift and settle
    return v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2
  })
  const lerp = (a: number, b: number) => (v: number) => a + (b - a) * v
  const end = to ?? { ...from, y: from.y + 30 }
  const x = useTransform(t, lerp(from.x, end.x))
  const y = useTransform(t, lerp(from.y, end.y))
  const width = useTransform(t, lerp(from.w, end.w))
  const height = useTransform(t, lerp(from.h, end.h))
  const rotate = useTransform(t, lerp(TILT[i], 0))
  const pad = useTransform(t, lerp(7, 0))
  // hands over to the card's own photo the moment it lands; on phones they fade as they straighten
  const opacity = useTransform(progress, (p) => (to ? (local(p, i) >= 0.995 ? 0 : 1) : 1 - local(p, i)))
  const shadow = useTransform(t, (v) => (v > 0.98 ? 0 : 1))

  return (
    <motion.figure className={styles.polaroid} style={{ x, y, width, height, rotate, padding: pad, opacity }}>
      <motion.span className={styles.shadow} style={{ opacity: shadow }} />
      <img src={heroPhotoUrl(id)} alt="" draggable={false} />
    </motion.figure>
  )
}
