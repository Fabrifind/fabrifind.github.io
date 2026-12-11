import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import { SearchPill } from '../components/SearchPill/SearchPill'
import { GuidedModal } from '../components/GuidedModal/GuidedModal'
import { DropOverlay } from '../components/DropOverlay/DropOverlay'
import { LibraryTeaser } from '../components/LibraryTeaser/LibraryTeaser'
import { SwatchFlight } from '../components/SwatchFlight/SwatchFlight'
import { CheckIcon, PinIcon, SourceIcon } from '../components/icons/icons'
import { usePriorities } from '../discover/PrioritiesContext'
import { useMode } from '../mode/ModeContext'
import { discoverHref } from '../discover/url'
import { useTag } from '../welcome/tag'
import { useWelcome } from '../welcome/WelcomeContext'
import { LANDING_SUBLINE, landingCopy } from '../welcome/personalise'
import styles from './Home.module.css'

/*
 * The landing (image 1). Earlier pieces it used (HeroQuestion, SearchLine,
 * ExampleChips, ScrollCue, PrioritiesPopover) are kept, just not shown here.
 */
export function Home() {
  const [query, setQuery] = useState('')
  const [image, setImage] = useState<string | null>(null)
  const [guided, setGuided] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const wrap = useRef<HTMLDivElement>(null)
  const hero = useRef<HTMLElement>(null)
  const board = useRef<HTMLDivElement>(null)
  const onImage = useCallback((src: string | null) => setImage(src), [])

  const tag = useTag()
  const { reducedMotion } = useWelcome()
  const copy = landingCopy(tag.role, tag.qty)
  const { priorities, defaults } = usePriorities()
  const { mode } = useMode()
  const navigate = useNavigate()
  const run = (q: string) => navigate(discoverHref({ q }, priorities, defaults, mode))

  // arriving from elsewhere with "search": focus the field
  const location = useLocation()
  const wantsSearch = (location.state as { focusSearch?: boolean } | null)?.focusSearch
  useEffect(() => {
    if (!wantsSearch) return
    window.scrollTo(0, 0)
    input.current?.focus({ preventScroll: true })
    navigate('.', { replace: true, state: null })
  }, [wantsSearch, navigate])

  // the polaroids fly only with motion on
  const flight = !reducedMotion

  return (
    <div ref={wrap} className={styles.landing}>
      <section ref={hero} className={styles.hero} aria-labelledby="hero-title">
        <div className={styles.stack}>
          <h1 id="hero-title" className={styles.title}>
            <span className={styles.nowrap}>Hours of fabric search,</span>{' '}
            <em className={`${styles.nowrap} ${styles.titleSerif}`}>done in minutes.</em>
          </h1>
          <p className={styles.subline}>{LANDING_SUBLINE}</p>

          <div className={styles.search}>
            <SearchPill ref={input} value={query} onChange={setQuery} image={image} onImage={onImage} />
          </div>

          <div className={styles.tryRow}>
            <span className={styles.tryLabel} id="try-label">
              Try:
            </span>
            <ul className={styles.chips} aria-labelledby="try-label">
              {copy.chips.map((c) => (
                <li key={c}>
                  <button type="button" className={styles.chip} onClick={() => run(c)}>
                    {c}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <button type="button" className={styles.guided} onClick={() => setGuided(true)}>
            Not sure where to start? Answer 3 quick questions
          </button>

          <ul className={styles.proofs}>
            <li>
              <CheckIcon size={15} /> Matched to your design
            </li>
            <li>
              <SourceIcon size={15} /> Every fact shows its source
            </li>
            <li>
              <PinIcon size={15} /> Indian sellers, small cuts
            </li>
          </ul>
        </div>

        <DropOverlay onImage={onImage} />
        <AnimatePresence>{guided && <GuidedModal onClose={() => setGuided(false)} />}</AnimatePresence>
      </section>

      <LibraryTeaser ref={board} flight={flight} />
      {flight && <SwatchFlight wrap={wrap} hero={hero} board={board} />}
    </div>
  )
}
