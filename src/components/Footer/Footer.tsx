import { Link } from 'react-router-dom'
import lockupWhite from '../../assets/brand/fabrifind-lockup-white.svg'
import styles from './Footer.module.css'

type Column = { heading: string; links: { to: string; label: string }[] }

const COLUMNS: Column[] = [
  {
    heading: 'Explore',
    links: [
      { to: '/library', label: 'Library' },
      { to: '/try-on', label: 'Try It On' },
      { to: '/community', label: 'Community' },
      { to: '/chat', label: 'Ask Fabrifind' },
    ],
  },
  {
    heading: 'Your space',
    links: [
      { to: '/wishlist', label: 'Wishlist' },
      { to: '/projects', label: 'My projects' },
      { to: '/sample-bag', label: 'Sample bag' },
      { to: '/profile', label: 'Profile' },
    ],
  },
  {
    heading: 'About',
    links: [
      { to: '/about', label: 'About Fabrifind' },
      { to: '/about#facts', label: 'How we check our facts' },
      { to: '/about#contact', label: 'Contact' },
    ],
  },
]

/** The burgundy band at the foot of every page: lockup and promise, three link columns, then © and About. */
export function Footer() {
  return (
    <footer id="site-footer" className={styles.footer}>
      <div className={styles.inner}>
        <div className={styles.top}>
          <div className={styles.brand}>
            <Link to="/" className={styles.home} aria-label="Fabrifind, home">
              <img src={lockupWhite} alt="" className={styles.lockup} />
            </Link>
            <p className={styles.promise}>
              The right fabric, <em className={styles.accent}>with proof.</em>
            </p>
            <p className={styles.line}>Every kind of fabric, with where it comes from, its story and how it suits your design.</p>
          </div>

          <nav className={styles.columns} aria-label="Footer">
            {COLUMNS.map((c) => (
              <div key={c.heading} className={styles.column}>
                <h2 className={styles.heading}>{c.heading}</h2>
                <ul className={styles.list}>
                  {c.links.map((l) => (
                    <li key={l.to}>
                      <Link to={l.to} className={styles.link}>
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        <div className={styles.bottom}>
          <p className={styles.copy}>© 2026 Fabrifind</p>
          <Link to="/about" className={styles.link}>
            About Fabrifind <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>
    </footer>
  )
}
