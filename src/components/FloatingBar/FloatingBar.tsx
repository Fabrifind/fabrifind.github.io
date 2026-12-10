import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useIntro } from '../../intro/IntroProvider'
import { CommunityIcon, HangerIcon, ProjectsIcon, SearchIcon, SwatchesIcon } from '../icons/icons'
import styles from './FloatingBar.module.css'

const LINKS = [
  { to: '/library', label: 'Swatch Library', short: 'Library', icon: <SwatchesIcon /> },
  { to: '/try-on', label: 'Try It On', short: 'Try on', icon: <HangerIcon /> },
  { to: '/projects', label: 'My Projects', short: 'Projects', icon: <ProjectsIcon /> },
  { to: '/community', label: 'Community', short: 'Community', icon: <CommunityIcon /> },
]

/** Back to the landing's "Describe your design" field, focused. */
export function focusLandingSearch() {
  const input = document.getElementById('make-search') as HTMLTextAreaElement | null
  if (!input) return false
  window.scrollTo({ top: 0, behavior: 'smooth' })
  input.focus({ preventScroll: true })
  return true
}

/**
 * The paper capsule floating at the bottom centre: icons, each named on a
 * paper label on hover or focus (a full-width bar with tiny labels on phones).
 * On the landing it arrives once the blind has risen.
 */
export function FloatingBar() {
  const { contentVisible, instant } = useIntro()
  const { pathname } = useLocation()
  const navigate = useNavigate()

  const search = () => {
    if (pathname === '/' && focusLandingSearch()) return
    navigate('/', { state: { focusSearch: true } })
  }

  return (
    <motion.nav
      aria-label="Primary"
      className={styles.bar}
      initial={false}
      animate={{ opacity: contentVisible ? 1 : 0, y: contentVisible || instant ? 0 : 8 }}
      transition={{ duration: instant ? 0 : 0.5, delay: instant ? 0 : 0.3 }}
      style={{ pointerEvents: contentVisible ? undefined : 'none' }}
    >
      <ul className={styles.items}>
        {LINKS.map((l) => (
          <li key={l.to}>
            <NavLink to={l.to} className={styles.item}>
              <span className={styles.icon} aria-hidden="true">
                {l.icon}
              </span>
              <span className={styles.label}>{l.label}</span>
              <span className={styles.short} aria-hidden="true">
                {l.short}
              </span>
              <span className={styles.tip} aria-hidden="true">
                {l.label}
              </span>
            </NavLink>
          </li>
        ))}
        <li>
          <button type="button" className={`${styles.item} ${styles.search}`} onClick={search}>
            <span className={styles.icon} aria-hidden="true">
              <SearchIcon size={20} />
            </span>
            <span className={styles.label}>Search: describe your design</span>
            <span className={styles.short} aria-hidden="true">
              Search
            </span>
            <span className={styles.tip} aria-hidden="true">
              Search
            </span>
          </button>
        </li>
      </ul>
    </motion.nav>
  )
}
