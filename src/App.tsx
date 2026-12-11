import { BrowserRouter, HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { LayoutGroup, MotionConfig, motion } from 'framer-motion'
// The opening blind, its pull cord and the old top bar (with the student/brand
// switch) are retired from the page but kept, so they can come back:
// IntroProvider stays mounted because a few pages read reducedMotion from it.
import { IntroProvider, useIntro } from './intro/IntroProvider'
import { Header } from './components/Header/Header'
import { WelcomeProvider, useWelcome } from './welcome/WelcomeContext'
import { SwatchTag } from './welcome/SwatchTag'
import { Home } from './pages/Home'
import { ComingNext } from './pages/ComingNext'
import { About } from './pages/About'
import { AboutTag } from './components/AboutTag/AboutTag'
import { Discover } from './pages/Discover'
import { Library } from './pages/Library'
import { Compare } from './pages/Compare'
import { MaterialPage } from './pages/MaterialPage'
import { CompareProvider } from './compare/CompareContext'
import { PrioritiesProvider } from './discover/PrioritiesContext'
import { StampDefs } from './components/EvidenceStamp/EvidenceStamp'
import { Dock } from './components/Dock/Dock'
import { Footer } from './components/Footer/Footer'
import { ModeToast } from './components/ModeToast/ModeToast'
import { ModeProvider } from './mode/ModeContext'
import { SavedProvider } from './saved/SavedContext'
import { WishlistPage } from './pages/Wishlist'
import { SampleBagPage } from './pages/SampleBag'
import { SellersPage } from './pages/Sellers'
import { AskProvider } from './ask/AskContext'
import { TryOn } from './pages/TryOn'
import { Projects } from './pages/Projects'
import { ProjectsProvider } from './projects/ProjectsContext'
import { Community } from './pages/Community'
import { CommunityProvider } from './community/CommunityContext'
import { Chat } from './pages/Chat'
import { Profile } from './pages/Profile'
import { SignInGate } from './profile/Parts'

/**
 * Not used any more (the blind is retired); kept with Blind and PullCord.
 * The blind and its cord belong to the landing only. There it gathers away
 * once you scroll, and comes back at the top of the page.
 */
export function useCurtain(home: boolean) {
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
  const { phase } = useWelcome()
  // no blind any more: no room kept for it at the top, on any page
  useLayoutEffect(() => {
    document.documentElement.dataset.blind = 'off'
    document.documentElement.dataset.curtain = 'away'
  }, [])
  // the landing is plain white (image 1); other pages keep their dot grid
  useLayoutEffect(() => {
    if (pathname === '/' || pathname === '/about' || pathname === '/profile') document.documentElement.dataset.plain = 'on'
    else if (pathname !== '/chat') delete document.documentElement.dataset.plain
  }, [pathname])
  // while the welcome tag hangs, the page behind is blurred, faded and out of reach
  const covered = phase === 'tag' || phase === 'forming'
  const behind = useRef<HTMLDivElement>(null)
  useEffect(() => {
    behind.current?.toggleAttribute('inert', covered)
  }, [covered])
  return (
    <motion.div
      initial={reducedMotion ? { opacity: 0 } : false}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
    >
      <MotionConfig reducedMotion="user">
      <LayoutGroup>
      <Header />
      {phase !== 'off' && phase !== 'flying' && <SwatchTag key="tag" />}
      <div ref={behind} className={`behind ${covered ? 'behind--covered' : ''}`}>
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/library" element={<Library />} />
          <Route path="/try-on" element={<TryOn />} />
          <Route path="/projects" element={<SignInGate what="projects"><Projects /></SignInGate>} />
          <Route path="/chat" element={<Chat />} />
          <Route path="/community" element={<Community />}>
            <Route path="post/:id" element={null} />
          </Route>
          <Route path="/wishlist" element={<SignInGate what="wishlist"><WishlistPage /></SignInGate>} />
          <Route path="/sample-bag" element={<SignInGate what="sample bag"><SampleBagPage /></SignInGate>} />
          <Route path="/about" element={<About />} />
          <Route path="/profile" element={<SignInGate what="profile"><Profile /></SignInGate>} />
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
      {/* the chat fills the screen: no footer or pinned tray under it */}
      {pathname !== '/chat' && <Footer />}
      {pathname !== '/chat' && <Dock />}
      </div>
      </LayoutGroup>
      </MotionConfig>
      {/* outside the page layer, so the welcome tag's blur never moves it */}
      <AboutTag />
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
          <WelcomeProvider>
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
          </WelcomeProvider>
        </ModeProvider>
      </IntroProvider>
    </Router>
  )
}
