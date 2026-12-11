import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useCompare } from '../../compare/CompareContext'
import { useWelcome } from '../../welcome/WelcomeContext'
import styles from './AboutTag.module.css'

/** Whether the page has scrolled past its first screen, and whether the site footer is on screen. */
function useScrollPlace(pathname: string) {
  const [place, setPlace] = useState({ past: false, footer: false })
  useEffect(() => {
    const check = () => {
      const footer = document.getElementById('site-footer')
      const next = {
        past: window.scrollY > window.innerHeight,
        footer: !!footer && footer.getBoundingClientRect().top < window.innerHeight,
      }
      setPlace((p) => (p.past === next.past && p.footer === next.footer ? p : next))
    }
    check()
    window.addEventListener('scroll', check, { passive: true })
    window.addEventListener('resize', check)
    return () => {
      window.removeEventListener('scroll', check)
      window.removeEventListener('resize', check)
    }
  }, [pathname])
  return place
}

/**
 * A small hang tag in the bottom-right corner that links to /about. It shows
 * only once you've scrolled past the first screen, and steps aside for the
 * footer and the compare tray. Desktop only (phones have About in the menu).
 */
export function AboutTag() {
  const { pathname } = useLocation()
  const { ids } = useCompare()
  const { phase } = useWelcome()
  // re-checked on each new page, since a short page can open with the footer already in view
  const { past, footer } = useScrollPlace(pathname)

  const trayOpen = pathname !== '/compare' && ids.length > 0
  const welcome = phase === 'tag' || phase === 'forming'
  const shown = past && !footer && !trayOpen && !welcome && pathname !== '/about'

  return (
    <AnimatePresence>
      {shown && (
        <motion.div
          key="about-tag"
          className={styles.wrap}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 12 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
        >
          <Link to="/about" className={styles.tag} aria-label="About Fabrifind">
            <svg className={styles.shape} viewBox="0 0 96 38" aria-hidden="true">
              {/* a rectangle with a notched left end and a punched hole */}
              <path
                className={styles.card}
                fillRule="evenodd"
                d="M14 1.5H91a3.5 3.5 0 0 1 3.5 3.5v28a3.5 3.5 0 0 1-3.5 3.5H14L1.5 23.5v-9Z M14 19a3 3 0 1 0 6 0a3 3 0 1 0-6 0Z"
              />
            </svg>
            <span className={styles.word} aria-hidden="true">
              About
            </span>
          </Link>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
