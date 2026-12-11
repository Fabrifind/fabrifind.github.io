import { useEffect, useState, type CSSProperties } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useCompare } from '../../compare/CompareContext'
import { useWelcome } from '../../welcome/WelcomeContext'
import styles from './AboutTag.module.css'

/** Gap kept between the tag and anything it steps up above (the tray, a page's own corner control). */
const CLEAR = 12
/** How far above the tag the footer's top edge is when the tag steps away. */
const FOOTER_GAP = 24

/**
 * Where the tag should sit: how far to lift it (0 = its usual corner) and
 * whether the burgundy footer has come up close to it.
 *
 * It lifts above the compare tray (its height is shared as --dock-h by the Dock)
 * and above any page control marked with data-corner-control that reaches into
 * the bottom-right corner, such as the chat box on /chat.
 */
function usePlace(el: HTMLElement | null, trayOpen: boolean, pathname: string) {
  const [place, setPlace] = useState({ lift: 0, footer: false })

  useEffect(() => {
    if (!el) return
    const root = document.documentElement
    let frame = 0

    const check = () => {
      frame = 0
      const vh = window.innerHeight
      const vw = window.innerWidth
      const box = el.getBoundingClientRect()
      // the corner band the tag lives in when it isn't lifted (a little generous, for the safe area)
      const band = 24 + (box.height || 44) + 24

      let lift = 0
      if (trayOpen) {
        const dock = parseFloat(getComputedStyle(root).getPropertyValue('--dock-h')) || 0
        if (dock > 0) lift = dock + CLEAR
      }
      // a page's own control in the corner: stand just above it
      const left = vw - box.width - 32
      document.querySelectorAll<HTMLElement>('[data-corner-control]').forEach((c) => {
        const r = c.getBoundingClientRect()
        if (!r.width || !r.height) return
        if (r.right < left || r.top >= vh || r.bottom < vh - band) return
        lift = Math.max(lift, vh - r.top + CLEAR)
      })
      lift = Math.ceil(lift)

      // the footer has its own About link, so the tag steps away just before the footer reaches it
      const foot = document.getElementById('site-footer')
      const footer = !!foot && foot.getBoundingClientRect().top < box.bottom + FOOTER_GAP

      setPlace((p) => (p.lift === lift && p.footer === footer ? p : { lift, footer }))
    }
    const soon = () => {
      if (!frame) frame = requestAnimationFrame(check)
    }

    check()
    window.addEventListener('scroll', soon, { passive: true })
    window.addEventListener('resize', soon)
    // after it glides up or down, look again from where it landed
    el.addEventListener('transitionend', soon)
    // the Dock rewrites --dock-h on <html> as the tray opens, grows and closes
    const watch = new MutationObserver(soon)
    watch.observe(root, { attributes: true, attributeFilter: ['style'] })
    // pages grow and shrink as they load
    const ro = new ResizeObserver(soon)
    ro.observe(document.body)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', soon)
      window.removeEventListener('resize', soon)
      el.removeEventListener('transitionend', soon)
      watch.disconnect()
      ro.disconnect()
    }
  }, [el, trayOpen, pathname])

  return place
}

/**
 * A small burgundy hang tag fixed to the bottom-right corner of every page,
 * linking to /about. Hidden only on /about itself and while the welcome tag is
 * open, and fades away just before the footer (which has its own About link)
 * reaches it. Steps up above the compare tray or a page's own corner control.
 */
export function AboutTag() {
  const { pathname } = useLocation()
  const { ids } = useCompare()
  const { phase } = useWelcome()
  const [el, setEl] = useState<HTMLDivElement | null>(null)

  const trayOpen = pathname !== '/compare' && ids.length > 0
  const welcome = phase === 'tag' || phase === 'forming'
  const shown = !welcome && pathname !== '/about' && pathname !== '/chat'
  const { lift, footer } = usePlace(el, trayOpen, pathname)

  return (
    <AnimatePresence>
      {shown && (
        <motion.div
          key="about-tag"
          ref={setEl}
          className={`${styles.wrap} ${footer ? styles.away : ''}`}
          // the CSS keeps whichever is higher: the usual corner or this lift
          style={{ '--lift': `${lift}px` } as CSSProperties}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
        >
          <Link to="/about" className={styles.link} aria-label="About Fabrifind">
            <span className={styles.tag} aria-hidden="true">
              <span className={styles.long}>About Fabrifind</span>
              <span className={styles.short}>About</span>
            </span>
          </Link>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
