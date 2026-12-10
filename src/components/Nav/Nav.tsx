import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useIntro } from '../../intro/IntroProvider'
import { MODES, type Mode } from '../../config/modes'
import { useMode } from '../../mode/ModeContext'
import { useSaved } from '../../saved/SavedContext'
import { BookmarkIcon, EnvelopeIcon, InfoIcon, ProfileIcon, ToteIcon } from '../icons/icons'
import wordmark from '../../assets/brand/fabrifind-wordmark.png'
import styles from './Nav.module.css'

const MODE_ORDER: Mode[] = ['student', 'brand']

/** "Design Student" · "Brand & Designer": two words, the active one stitched underneath. */
function ModeWords({ className }: { className: string }) {
  const { mode, setMode } = useMode()
  return (
    <div className={className} role="group" aria-label="Browsing as">
      {MODE_ORDER.map((m, i) => (
        <span key={m} className={styles.modeItem}>
          {i > 0 && (
            <span className={styles.modeDot} aria-hidden="true">
              ·
            </span>
          )}
          <button
            type="button"
            className={styles.mode}
            aria-pressed={mode === m}
            onClick={() => setMode(m)}
          >
            {MODES[m].label}
          </button>
        </span>
      ))}
    </div>
  )
}

type IconLink = { to: string; label: string; icon: ReactNode; badge?: ReactNode }

/** Top bar: logo on the left; mode words, a stitched divider and five icons on the right. */
export function Nav() {
  const { navLogoRef, logoInNav, contentVisible, instant } = useIntro()
  const { showNote } = useMode()
  const { bag } = useSaved()
  const { pathname } = useLocation()
  const [solid, setSolid] = useState(false)

  // clear at the top of the page; a paper backing once things scroll beneath it
  useEffect(() => {
    const onScroll = () => setSolid(window.scrollY > 4)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const icons: IconLink[] = [
    // the envelope opens Chat: Ask Fabrifind and Messages
    { to: '/chat', label: 'Chat', icon: <EnvelopeIcon /> },
    { to: '/wishlist', label: 'Wishlist', icon: <BookmarkIcon /> },
    {
      to: '/sample-bag',
      label: 'Sample bag',
      icon: <ToteIcon />,
      badge: bag.length > 0 && (
        <span className={styles.count} aria-hidden="true">
          {bag.length}
        </span>
      ),
    },
    { to: '/about', label: 'About us', icon: <InfoIcon /> },
    { to: '/profile', label: 'Profile', icon: <ProfileIcon /> },
  ]

  const fade = {
    initial: false as const,
    animate: { opacity: contentVisible ? 1 : 0 },
    transition: { duration: instant ? 0 : 0.5, delay: instant ? 0 : 0.15 },
  }

  return (
    <header className={`${styles.nav} ${solid ? styles.solid : ''}`}>
      <div className={styles.row}>
        <Link to="/" className={styles.logo} aria-label="Fabrifind, home">
          <span
            ref={navLogoRef}
            className={styles.wordmark}
            style={{ opacity: logoInNav ? 1 : 0 }}
          >
            <img src={wordmark} alt="" draggable={false} />
          </span>
        </Link>

        <motion.div className={styles.right} {...fade}>
          <div className={styles.modesWrap}>
            <ModeWords className={styles.modes} />
            {showNote && pathname === '/' && <p className={styles.note}>switch anytime</p>}
          </div>
          <span className={styles.divider} aria-hidden="true" />
          <nav aria-label="Your things">
            <ul className={styles.icons}>
              {icons.map((l) => (
                <li key={l.to}>
                  <NavLink
                    to={l.to}
                    className={styles.icon}
                    aria-label={l.badge ? `${l.label}, ${bag.length} ${bag.length === 1 ? 'item' : 'items'}` : l.label}
                  >
                    {l.icon}
                    {l.badge}
                    <span className={styles.tip} aria-hidden="true">
                      {l.label}
                    </span>
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        </motion.div>
      </div>

      {/* phones: the mode words get a row of their own */}
      <motion.div className={styles.modeRow} {...fade}>
        <ModeWords className={styles.modes} />
        {showNote && pathname === '/' && <p className={styles.note}>switch anytime</p>}
      </motion.div>
    </header>
  )
}
