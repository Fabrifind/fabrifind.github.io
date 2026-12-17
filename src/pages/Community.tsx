import { heroPhotoUrl } from '../fabric/texture'
import { useCallback, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { Link, useMatch, useNavigate, useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useReveal } from '../intro/reveal'
import { byId } from '../data/materials'
import { useCommunity } from '../community/CommunityContext'
import { getMe } from '../community/me'
import { CIRCLES, MENTORS, MENTOR_NOTE, isCircle, personById, type CircleId } from '../community/seed'
import { CommunityUIContext, type CommunityUI } from '../community/ui'
import { Stories } from '../community/Stories'
import { Thread } from '../community/Thread'
import { Connect } from '../community/Connect'
import { Mentors } from '../community/Mentors'
import { ProfileDrawer } from '../community/ProfileDrawer'
import { MeCard } from '../community/components/MeFields'
import { Avatar } from '../community/components/Bits'
import { Modal } from '../community/components/Modal'
import uiStyles from '../community/components/ui.module.css'
import styles from './Community.module.css'

type Tab = 'stories' | 'connect' | 'mentors'
const TABS: { id: Tab; label: string }[] = [
  { id: 'stories', label: 'Stories' },
  { id: 'connect', label: 'Connect' },
  { id: 'mentors', label: 'Mentors' },
]
const isTab = (v: unknown): v is Tab => TABS.some((t) => t.id === v)

/**
 * /community: stories, connections and mentors. The tab and circle live in the
 * query (?tab=connect, ?circle=materials) so links and the back button keep them;
 * a thread is /community/post/:id inside the same frame.
 */
export function Community() {
  const reveal = useReveal()
  const c = useCommunity()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const thread = useMatch('/community/post/:id')?.params.id
  const tab: Tab = thread ? 'stories' : isTab(params.get('tab')) ? (params.get('tab') as Tab) : 'stories'
  const circle: CircleId = isCircle(params.get('circle')) ? (params.get('circle') as CircleId) : 'all'

  const [profile, setProfile] = useState<string | null>(null)
  const [asking, setAsking] = useState<null | (() => void)>(null)
  const [rules, setRules] = useState(false)
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])

  // opening or leaving a thread starts at the top
  useLayoutEffect(() => {
    window.scrollTo(0, 0)
  }, [thread])

  // phones: the circles are a sideways row; keep the active one in view
  const circlesRef = useRef<HTMLUListElement>(null)
  useLayoutEffect(() => {
    const ul = circlesRef.current
    if (!ul || ul.scrollWidth <= ul.clientWidth) return
    const btn = ul.querySelector<HTMLElement>('[aria-pressed="true"]')
    const li = btn?.parentElement
    if (!li) return
    const pad = parseFloat(getComputedStyle(ul).paddingLeft) || 0
    if (li.offsetLeft - pad < ul.scrollLeft || li.offsetLeft + li.offsetWidth > ul.scrollLeft + ul.clientWidth)
      ul.scrollLeft = Math.max(0, li.offsetLeft - pad)
  }, [circle])

  const goTab = useCallback(
    (t: Tab) => {
      const next = new URLSearchParams()
      if (t !== 'stories') next.set('tab', t)
      if (circle !== 'all') next.set('circle', circle)
      navigate({ pathname: '/community', search: next.toString() })
    },
    [circle, navigate],
  )

  const goCircle = (id: CircleId) => {
    const next = new URLSearchParams(thread ? '' : params)
    if (id === 'all') next.delete('circle')
    else next.set('circle', id)
    if (thread) navigate({ pathname: '/community', search: next.toString() })
    else setParams(next, { replace: true })
  }

  const ui = useMemo<CommunityUI>(
    () => ({
      openProfile: setProfile,
      requireMe: (then) => {
        if (getMe()) then()
        else setAsking(() => then)
      },
      goTab,
    }),
    [goTab],
  )

  const onTabKey = (e: KeyboardEvent, i: number) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!d) return
    e.preventDefault()
    const j = (i + d + TABS.length) % TABS.length
    tabRefs.current[j]?.focus()
    goTab(TABS[j].id)
  }

  // "Talked about": the materials tagged most across posts
  const talked = useMemo(() => {
    const n = new Map<string, number>()
    c.posts.forEach((p) => p.materials.forEach((m) => n.set(m, (n.get(m) ?? 0) + 1)))
    return [...n.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4)
  }, [c.posts])

  const weekMentors = MENTORS.filter((m) => MENTOR_NOTE[m.personId]).slice(0, 3)

  return (
    <CommunityUIContext.Provider value={ui}>
      <section className={styles.page} aria-labelledby="community-title">
        <motion.header className={styles.head} {...reveal(0, { y: 8 })}>
          <h1 id="community-title" className={styles.title}>
            Community <span className={styles.script}>stories, connections and mentors</span>
          </h1>
          <div className={styles.tabs} role="tablist" aria-label="Community sections">
            {TABS.map((t, i) => (
              <button
                key={t.id}
                ref={(el) => (tabRefs.current[i] = el)}
                type="button"
                role="tab"
                id={`tab-${t.id}`}
                aria-selected={tab === t.id}
                aria-controls="community-panel"
                tabIndex={tab === t.id ? 0 : -1}
                className={styles.tab}
                onClick={() => goTab(t.id)}
                onKeyDown={(e) => onTabKey(e, i)}
              >
                {t.label}
              </button>
            ))}
          </div>
        </motion.header>

        {/* circles only filter stories and connections: the mentor cards get their space */}
        <div className={`${styles.grid} ${tab === 'mentors' ? styles.noCircles : ''}`}>
          {tab !== 'mentors' && (
          <motion.nav className={styles.circles} aria-label="Circles" {...reveal(0.05, { y: 8 })}>
            <p className={styles.kicker} aria-hidden="true">
              Circles
            </p>
            <ul ref={circlesRef}>
              {CIRCLES.map((x) => (
                <li key={x.id}>
                  <button
                    type="button"
                    className={styles.circle}
                    aria-pressed={circle === x.id}
                    onClick={() => goCircle(x.id)}
                  >
                    <span className={styles.circleName}>{x.name}</span>
                    <span className={styles.circleNote}>{x.note}</span>
                  </button>
                </li>
              ))}
            </ul>
          </motion.nav>
          )}

          <motion.div
            id="community-panel"
            role="tabpanel"
            aria-labelledby={`tab-${tab}`}
            className={styles.centre}
            {...reveal(0.1, { y: 10 })}
          >
            {thread ? (
              <Thread id={thread} />
            ) : tab === 'connect' ? (
              <Connect circle={circle} />
            ) : tab === 'mentors' ? (
              <Mentors />
            ) : (
              <Stories circle={circle} />
            )}
          </motion.div>

          <motion.aside className={styles.right} aria-label="Around the community" {...reveal(0.15, { y: 10 })}>
            {/* the Mentors tab already lists mentors in the main column */}
            {(thread || tab !== 'mentors') && (
            <section className={styles.panel} aria-labelledby="week-title">
              <h2 id="week-title" className={styles.panelTitle}>
                Mentors this week
              </h2>
              <ul className={styles.mentorList}>
                {weekMentors.map((m) => {
                  const p = personById(m.personId)!
                  return (
                    <li key={m.personId}>
                      <button type="button" className={styles.mentor} onClick={() => setProfile(p.id)}>
                        <Avatar name={p.name} tint="sage" size="md" />
                        <span>
                          <span className={styles.mentorName}>{p.name}</span>
                          <span className={styles.mentorNote}>{MENTOR_NOTE[m.personId]}</span>
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
              <button type="button" className={styles.more} onClick={() => goTab('mentors')}>
                see all mentors <span aria-hidden="true">→</span>
              </button>
            </section>
            )}

            <section className={styles.panel} aria-labelledby="talked-title">
              <h2 id="talked-title" className={styles.panelTitle}>
                Talked about
              </h2>
              <ul className={styles.talked}>
                {talked.map(([id, n]) => {
                  const m = byId(id)
                  if (!m) return null
                  return (
                    <li key={id}>
                      <Link to={`/material/${id}`} className={styles.talk}>
                        <span className={styles.swatch} style={{ backgroundImage: `url(${heroPhotoUrl(id)})` }} aria-hidden="true" />
                        <span className={styles.talkName}>{m.name.split(' / ')[0].replace(/\s*\(.*\)/, '')}</span>
                        <span className={styles.talkCount}>
                          {n} {n === 1 ? 'post' : 'posts'}
                        </span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </section>

            <button type="button" className={styles.more} aria-haspopup="dialog" onClick={() => setRules(true)}>
              House rules <span aria-hidden="true">→</span>
            </button>
          </motion.aside>
        </div>

        <p className={styles.fine}>People, posts and replies here are examples. Linked sources are real.</p>

        <div className="visually-hidden" aria-live="polite" role="status">
          {c.announcement}
        </div>
        {c.toast && (
          <div key={c.toast.id} className={styles.toast} role="status">
            {c.toast.text}
          </div>
        )}

        {rules && (
          <Modal labelledBy="rules-title" onClose={() => setRules(false)}>
            <h2 id="rules-title" className={styles.rulesTitle}>
              House rules
            </h2>
            <p className={styles.rules}>
              Share what you know and say where it came from. News needs a verified role or a source link. Be kind to students.
            </p>
            <div className={styles.rulesEnd}>
              <button type="button" className={uiStyles.ink} onClick={() => setRules(false)}>
                close
              </button>
            </div>
          </Modal>
        )}
        {profile && <ProfileDrawer id={profile} onClose={() => setProfile(null)} />}
        {asking && (
          <MeCard
            onCancel={() => setAsking(null)}
            onDone={() => {
              const then = asking
              setAsking(null)
              then()
            }}
          />
        )}
      </section>
    </CommunityUIContext.Provider>
  )
}
