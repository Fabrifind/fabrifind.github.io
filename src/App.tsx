import { BrowserRouter, HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useEffect, useLayoutEffect, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { IntroProvider, useIntro } from './intro/IntroProvider'
import { Blind } from './components/Blind/Blind'
import { PullCord } from './components/PullCord/PullCord'
import { IntroLabel } from './components/FabricLabel/IntroLabel'
import { Nav } from './components/Nav/Nav'
import { Home } from './pages/Home'
import { ComingNext } from './pages/ComingNext'
import { Discover } from './pages/Discover'
import { Library } from './pages/Library'
import { Compare } from './pages/Compare'
import { MaterialPage } from './pages/MaterialPage'
import { CompareTray } from './components/CompareTray/CompareTray'
import { useCompare } from './compare/CompareContext'
import { CompareProvider } from './compare/CompareContext'
import { PrioritiesProvider } from './discover/PrioritiesContext'
import { StampDefs } from './components/EvidenceStamp/EvidenceStamp'
import { FloatingBar } from './components/FloatingBar/FloatingBar'
import { ModeToast } from './components/ModeToast/ModeToast'
import { ModeProvider } from './mode/ModeContext'
import { SavedProvider } from './saved/SavedContext'
import { WishlistPage } from './pages/Saved'
import { SampleBagPage } from './pages/SampleBag'
import { SellersPage } from './pages/Sellers'
import { AskProvider } from './ask/AskContext'
import { TryOn } from './pages/TryOn'
import { Projects } from './pages/Projects'
import { ProjectsProvider } from './projects/ProjectsContext'
import { Community } from './pages/Community'
import { CommunityProvider } from './community/CommunityContext'
import { Chat } from './pages/Chat'

/**
 * The blind and its cord belong to the landing only. There it gathers away
 * once you scroll, and comes back at the top of the page.
 */
function useCurtain(home: boolean) {
  const { stage } = useIntro()
  const [scrolled, setScrolled] = useState(false)

  // before paint, so other pages don't open with a gap where the blind would be
  useLayoutEffect(() => {
    document.documentElement.dataset.blind = home ? 'on' : 'off'
  }, [home])

  useEffect(() => {
    if (!home) return
    const onScroll = () => setScrolled(window.scrollY > 12)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [home])

  // never hide it mid-intro
  const away = home && scrolled && stage === 'done'

  // the fixed top bar follows: under the strip, or at the very top once it's gone
  useLayoutEffect(() => {
    document.documentElement.dataset.curtain = away ? 'away' : 'on'
  }, [away])

  return { shown: home, away }
}

/** Old addresses keep working: /fitting-room → /try-on and so on, query intact. */
function Moved({ to }: { to: string }) {
  const { search } = useLocation()
  return <Navigate to={`${to}${search}`} replace />
}

function Shell() {
  const { reducedMotion } = useIntro()
  const { pathname } = useLocation()
  const { ids } = useCompare()
  // Always where comparing is possible (Results, the Swatch Library, each material page);
  // elsewhere once something is pinned. Never over the landing hero or on the compare page itself.
  const comparable = pathname === '/discover' || pathname === '/library' || /^\/material\/[^/]+\/?$/.test(pathname)
  const tray = comparable || (ids.length > 0 && !['/', '/compare'].includes(pathname))
  const curtain = useCurtain(pathname === '/')
  return (
    <motion.div
      initial={reducedMotion ? { opacity: 0 } : false}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
    >
      {curtain.shown && (
        <div className={`curtain ${curtain.away ? 'curtain--away' : ''}`}>
          <Blind />
          <IntroLabel />
          <PullCord />
        </div>
      )}
      <Nav />
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/library" element={<Library />} />
          <Route path="/try-on" element={<TryOn />} />
          <Route path="/projects" element={<Projects />} />
          <Route path="/chat" element={<Chat />} />
          <Route path="/community" element={<Community />}>
            <Route path="post/:id" element={null} />
          </Route>
          <Route path="/wishlist" element={<WishlistPage />} />
          <Route path="/sample-bag" element={<SampleBagPage />} />
          <Route path="/about" element={<ComingNext title="About us" />} />
          <Route path="/profile" element={<ComingNext title="Profile" />} />
          <Route path="/fitting-room" element={<Moved to="/try-on" />} />
          <Route path="/try-it-on" element={<Moved to="/try-on" />} />
          <Route path="/scrapbook" element={<Moved to="/projects" />} />
          <Route path="/discover" element={<Discover />} />
          <Route path="/compare" element={<Compare />} />
          <Route path="/material/:id" element={<MaterialPage />} />
          <Route path="/material/:id/sellers" element={<SellersPage />} />
          <Route path="*" element={<ComingNext title="Lost a thread" />} />
        </Routes>
      </main>
      <AnimatePresence initial={false}>{tray && <CompareTray key="tray" />}</AnimatePresence>
      <FloatingBar />
      <ModeToast />
    </motion.div>
  )
}

// Opened straight from disk (file://) there's no server to answer /library etc.,
// so routes live in the hash instead: index.html#/library
// On a server, paths start after the site's base (e.g. /fabrifind/ on GitHub Pages).
const fromDisk = window.location.protocol === 'file:'
function Router({ children }: { children: ReactNode }) {
  return fromDisk ? (
    <HashRouter>{children}</HashRouter>
  ) : (
    <BrowserRouter basename={import.meta.env.VITE_SITE_BASE}>{children}</BrowserRouter>
  )
}

export function App() {
  return (
    <Router>
      <IntroProvider>
        <ModeProvider>
          <PrioritiesProvider>
            <SavedProvider>
              <ProjectsProvider>
                <CompareProvider>
                  <AskProvider>
                    <CommunityProvider>
                      <StampDefs />
                      <Shell />
                    </CommunityProvider>
                  </AskProvider>
                </CompareProvider>
              </ProjectsProvider>
            </SavedProvider>
          </PrioritiesProvider>
        </ModeProvider>
      </IntroProvider>
    </Router>
  )
}
