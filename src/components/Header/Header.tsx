import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Lockup } from '../Brand/Logo'
import { useSaved } from '../../saved/SavedContext'
import { useFlying } from '../../saved/sample'
import { signIn, signOut, useSignedIn } from '../../community/me'
import { useProjects } from '../../projects/ProjectsContext'
import { ProfileMenu } from './ProfileMenu'
import { useWelcome } from '../../welcome/WelcomeContext'
import { BagIcon, CloseIcon, HeartIcon, InfoIcon, MenuIcon, PersonIcon, TilesIcon } from '../icons/icons'
import { AskPreview, CommunityPreview, LibraryPreview, TryOnPreview } from './Previews'
import { ViewChoices, ViewSwitch, useViewLabel } from './ViewSwitch'
import styles from './Header.module.css'

type PageLink = {
  to: string
  label: string
  preview: ReactNode
  text: string
  cta: string
  pill?: boolean
}

const PAGES: PageLink[] = [
  {
    to: '/library',
    label: 'Library',
    preview: <LibraryPreview />,
    text: 'Every material by fibre family, with how it’s made, how it behaves and where it comes from.',
    cta: 'Open the library',
  },
  {
    to: '/try-on',
    label: 'Try It On',
    preview: <TryOnPreview />,
    text: 'Put any fabric on a garment and see how it looks before ordering a sample.',
    cta: 'Try a fabric',
  },
  {
    to: '/community',
    label: 'Community',
    preview: <CommunityPreview />,
    text: 'Share your work, ask other designers and get help from mentors.',
    cta: 'Join the conversation',
  },
  {
    to: '/chat',
    label: 'Ask Fabrifind',
    preview: <AskPreview />,
    text: 'Ask anything about a material. Every answer shows its sources.',
    cta: 'Ask a question',
    pill: true,
  },
]

const OPEN_DELAY = 120
const CLOSE_DELAY = 160

/** One top link with its preview card (opens on hover or keyboard focus). */
function PageItem({ page, fade }: { page: PageLink; fade: object }) {
  const [open, setOpen] = useState(false)
  const timer = useRef<number>()
  const id = `preview-${page.to.slice(1)}`
  const later = (v: boolean, ms: number) => {
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setOpen(v), ms)
  }
  useEffect(() => () => clearTimeout(timer.current), [])
  const { pathname } = useLocation()
  useEffect(() => setOpen(false), [pathname])

  return (
    <motion.li
      className={styles.pageItem}
      {...fade}
      onPointerEnter={(e) => e.pointerType === 'mouse' && later(true, OPEN_DELAY)}
      onPointerLeave={(e) => e.pointerType === 'mouse' && later(false, CLOSE_DELAY)}
      onFocus={() => later(true, 0)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) later(false, 0)
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) {
          setOpen(false)
          ;(e.currentTarget.querySelector('a') as HTMLElement | null)?.focus()
        }
      }}
    >
      <NavLink to={page.to} className={page.pill ? styles.pill : styles.pageLink} aria-describedby={open ? id : undefined}>
        {page.label}
      </NavLink>
      <AnimatePresence>
        {open && (
          <motion.div
            id={id}
            className={`${styles.card} ${page.pill ? styles.cardEnd : ''}`}
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4, transition: { duration: 0.12 } }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
          >
            <div className={styles.preview}>{page.preview}</div>
            <p className={styles.cardText}>{page.text}</p>
            <Link to={page.to} className={styles.cardLink}>
              {page.cta} <span aria-hidden="true">→</span>
            </Link>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.li>
  )
}

function useIcons() {
  const saved = useSaved()
  // signed out: no personal counts on the icons
  const signedIn = useSignedIn()
  const wishlist = signedIn ? saved.wishlist : []
  // while a swatch is flying into the bag, the count waits for it to land
  const flying = useFlying()
  const bagN = signedIn ? Math.max(0, saved.bag.length - flying) : 0
  const count = (n: number) => (n > 0 ? `, ${n} ${n === 1 ? 'item' : 'items'}` : '')
  return [
    { to: '/wishlist', label: 'Wishlist', icon: <HeartIcon size={20} />, n: wishlist.length, aria: `Wishlist${count(wishlist.length)}` },
    { to: '/projects', label: 'My projects', icon: <TilesIcon size={20} />, n: 0, aria: 'My projects' },
    { to: '/sample-bag', label: 'Sample bag', icon: <BagIcon size={20} />, n: bagN, aria: `Sample bag${count(bagN)}` },
  ]
}


/**
 * The top bar on every page: the lockup (home) on the left; Library, Try It On,
 * Community, Ask Fabrifind, then Wishlist, My projects, Sample bag and the profile badge.
 * Hidden while the welcome tag hangs; right after it, the lockup flies in from the tag.
 */
export function Header() {
  const { phase, openTag } = useWelcome()
  const { short } = useViewLabel()
  const [viewOpen, setViewOpen] = useState(false)
  const icons = useIcons()
  const signedIn = useSignedIn()
  const { toast } = useProjects()
  const [solid, setSolid] = useState(false)
  const [menu, setMenu] = useState(false)
  const { pathname } = useLocation()
  const menuBtn = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onScroll = () => setSolid(window.scrollY > 4)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => setMenu(false), [pathname])
  useEffect(() => {
    if (!menu) setViewOpen(false)
  }, [menu])

  // the full menu on phones: focus inside, Escape closes, the page can't scroll under it
  useEffect(() => {
    if (!menu) return
    panel.current?.querySelector<HTMLElement>('a, button')?.focus()
    const html = document.documentElement
    const prev = html.style.overflow
    html.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenu(false)
        menuBtn.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      html.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [menu])

  // no header at all while the tag hangs over the page
  if (phase === 'tag' || phase === 'forming') return null

  // straight after the tag: everything but the lockup fades in
  // (`initial` only counts when they first appear; `animate` stays put so the fade always finishes)
  const fade = {
    initial: phase === 'flying' ? { opacity: 0 } : (false as const),
    animate: { opacity: 1 },
    transition: { duration: 0.4, delay: 0.3 },
  }

  return (
    <header className={`${styles.header} ${solid ? styles.solid : ''}`}>
      <div className={styles.row}>
        <Link to="/" className={styles.home} aria-label="Fabrifind, home">
          <Lockup layoutId="brand-lockup" className={styles.lockup} />
        </Link>

        <nav aria-label="Main" className={styles.main}>
          <ul className={styles.pages}>
            {PAGES.map((p) => (
              <PageItem key={p.to} page={p} fade={fade} />
            ))}
          </ul>
          <motion.span className={styles.divider} aria-hidden="true" {...fade} />
          <motion.ul className={styles.icons} {...fade}>
            {icons.map((l) => (
              <li key={l.to}>
                <NavLink
                  to={l.to}
                  className={styles.icon}
                  aria-label={l.aria}
                  data-bag-target={l.to === '/sample-bag' ? '' : undefined}
                  // a mouse click doesn't keep focus here, so a later key press can't bring up a ring
                  onClick={(e) => e.detail > 0 && e.currentTarget.blur()}
                >
                  {l.icon}
                  {l.n > 0 && (
                    <span className={styles.count} aria-hidden="true">
                      {l.n}
                    </span>
                  )}
                  <span className={styles.tip} aria-hidden="true">
                    {l.label}
                  </span>
                </NavLink>
              </li>
            ))}
            <li className={styles.badgeItem}>
              <ProfileMenu />
              <ViewSwitch />
            </li>
          </motion.ul>
        </nav>

        <motion.button
          ref={menuBtn}
          type="button"
          className={styles.menuBtn}
          aria-expanded={menu}
          aria-controls="site-menu"
          aria-label="Menu"
          data-menu-target=""
          onClick={() => setMenu(true)}
          {...fade}
        >
          <MenuIcon />
        </motion.button>
      </div>

      <AnimatePresence>
        {menu && (
          <motion.div
            ref={panel}
            id="site-menu"
            className={styles.sheet}
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <div className={styles.sheetTop}>
              <Link to="/" className={styles.home} aria-label="Fabrifind, home">
                <Lockup className={styles.lockup} />
              </Link>
              <button
                type="button"
                className={styles.menuBtn}
                aria-label="Close menu"
                onClick={() => {
                  setMenu(false)
                  menuBtn.current?.focus()
                }}
              >
                <CloseIcon size={22} />
              </button>
            </div>
            <div className={styles.sheetView}>
              <button
                type="button"
                className={styles.sheetViewBtn}
                aria-expanded={viewOpen}
                aria-controls={viewOpen ? 'sheet-view-menu' : undefined}
                onClick={() => setViewOpen((v) => !v)}
              >
                {short ? `Viewing as ${short}` : 'Set your view'} <span aria-hidden="true">·</span>{' '}
                <span className={styles.sheetViewChange}>change</span>
              </button>
              {viewOpen && (
                <div className={styles.sheetViewMenu}>
                  <ViewChoices
                    id="sheet-view-menu"
                    onDone={() => setViewOpen(false)}
                    onEdit={() => {
                      setMenu(false)
                      openTag(1)
                    }}
                  />
                </div>
              )}
            </div>
            <ul className={styles.sheetPages}>
              {PAGES.map((p) => (
                <li key={p.to}>
                  <NavLink to={p.to} className={styles.sheetPage}>
                    {p.label}
                  </NavLink>
                </li>
              ))}
            </ul>
            <ul className={styles.sheetIcons}>
              {icons.map((l) => (
                <li key={l.to}>
                  <NavLink to={l.to} className={styles.sheetIcon}>
                    <span className={styles.sheetGlyph} aria-hidden="true">
                      {l.icon}
                    </span>
                    {l.label}
                    {l.n > 0 && <span className={styles.sheetCount}>{l.n}</span>}
                  </NavLink>
                </li>
              ))}
              {signedIn ? (
                <>
                  <li>
                    <NavLink to="/profile" end className={styles.sheetIcon}>
                      <span className={styles.sheetGlyph} aria-hidden="true">
                        <PersonIcon size={20} />
                      </span>
                      Profile
                    </NavLink>
                  </li>
                  <li>
                    <Link to="/profile?tab=settings" className={styles.sheetIcon}>
                      <span className={styles.sheetGlyph} aria-hidden="true">
                        <span className={styles.sheetGear}>⚙</span>
                      </span>
                      Settings
                    </Link>
                  </li>
                  <li>
                    <button
                      type="button"
                      className={styles.sheetIcon}
                      onClick={() => {
                        setMenu(false)
                        signOut()
                        toast({ text: 'Signed out' })
                      }}
                    >
                      <span className={styles.sheetGlyph} aria-hidden="true">
                        <PersonIcon size={20} />
                      </span>
                      Sign out
                    </button>
                  </li>
                </>
              ) : (
                <li>
                  <button
                    type="button"
                    className={styles.sheetIcon}
                    onClick={() => {
                      setMenu(false)
                      signIn()
                      toast({ text: 'Signed in as the demo account' })
                    }}
                  >
                    <span className={styles.sheetGlyph} aria-hidden="true">
                      <PersonIcon size={20} />
                    </span>
                    Sign in
                  </button>
                </li>
              )}
              <li>
                <NavLink to="/about" className={styles.sheetIcon}>
                  <span className={styles.sheetGlyph} aria-hidden="true">
                    <InfoIcon size={20} />
                  </span>
                  About Fabrifind
                </NavLink>
              </li>
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}
