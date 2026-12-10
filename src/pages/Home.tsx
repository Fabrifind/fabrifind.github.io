import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { HeroQuestion } from '../components/HeroQuestion/HeroQuestion'
import { SearchLine } from '../components/SearchLine/SearchLine'
import { ExampleChips } from '../components/ExampleChips/ExampleChips'
import { GuidedModal } from '../components/GuidedModal/GuidedModal'
import { DropOverlay } from '../components/DropOverlay/DropOverlay'
import { ScrollCue } from '../components/ScrollCue/ScrollCue'
import { LibraryTeaser } from '../components/LibraryTeaser/LibraryTeaser'
import { PrioritiesPopover } from '../components/PrioritiesPopover/PrioritiesPopover'
import { useReveal } from '../intro/reveal'
import { useIntro } from '../intro/IntroProvider'
import styles from './Home.module.css'

export function Home() {
  const reveal = useReveal()
  const [query, setQuery] = useState('')
  const [image, setImage] = useState<string | null>(null)
  const [guided, setGuided] = useState(false)
  const [matters, setMatters] = useState(false)
  const input = useRef<HTMLTextAreaElement>(null)
  const mattersBtn = useRef<HTMLButtonElement>(null)
  const closeMatters = useCallback(() => setMatters(false), [])

  const onImage = useCallback((src: string | null) => setImage(src), [])

  // the floating bar's magnifier, from another page: focus the question once it's showing
  const location = useLocation()
  const navigate = useNavigate()
  const { contentVisible } = useIntro()
  const wantsSearch = (location.state as { focusSearch?: boolean } | null)?.focusSearch
  useEffect(() => {
    if (!wantsSearch || !contentVisible) return
    window.scrollTo(0, 0)
    input.current?.focus({ preventScroll: true })
    navigate('.', { replace: true, state: null })
  }, [wantsSearch, contentVisible, navigate])

  return (
    <>
    <section className={styles.centre} aria-labelledby="question">
      <div className={styles.stack}>
        <HeroQuestion id="question" />
        <SearchLine
          ref={input}
          value={query}
          onChange={setQuery}
          image={image}
          onImage={onImage}
          labelledBy="question"
        />
        <motion.div className={styles.links} {...reveal(0.4, { y: 6, duration: 0.35 })}>
          <button type="button" className={styles.guided} onClick={() => setGuided(true)}>
            not sure? answer 3 quick questions <span aria-hidden="true">→</span>
          </button>
          <span className={styles.mattersWrap}>
            <button
              ref={mattersBtn}
              type="button"
              className={styles.guided}
              aria-expanded={matters}
              aria-controls="what-matters"
              onClick={() => setMatters((o) => !o)}
            >
              set what matters <span aria-hidden="true">✦</span>
            </button>
          </span>
        </motion.div>
        <ExampleChips
          baseDelay={0.48}
          onPick={(v) => {
            setQuery(v)
            input.current?.focus()
          }}
        />
      </div>

      <DropOverlay onImage={onImage} />
      <AnimatePresence>{guided && <GuidedModal onClose={() => setGuided(false)} />}</AnimatePresence>
      <AnimatePresence>
        {matters && <PrioritiesPopover onClose={closeMatters} anchor={mattersBtn} />}
      </AnimatePresence>
      <ScrollCue />
    </section>
    <LibraryTeaser />
    </>
  )
}
