import { useMemo, useState } from 'react'
import { useCommunity } from './CommunityContext'
import { OPEN_LABEL, PEOPLE, circleById, type CircleId, type Person, type Role } from './seed'
import { useCommunityUI } from './ui'
import { Avatar } from './components/Bits'
import { SearchIcon } from '../components/icons/icons'
import ui from './components/ui.module.css'
import styles from './Connect.module.css'

type Who = 'everyone' | 'students' | 'designers' | 'brands' | 'suppliers'
const WHO: { id: Who; label: string; roles: Role[] }[] = [
  { id: 'everyone', label: 'everyone', roles: [] },
  { id: 'students', label: 'students', roles: ['student'] },
  { id: 'designers', label: 'designers', roles: ['designer'] },
  { id: 'brands', label: 'brands', roles: ['brand'] },
  { id: 'suppliers', label: 'weavers & suppliers', roles: ['supplier'] },
]

/** follow (toggles) and connect (sends once), both remembered in this browser.
 *  On a Connect card, connect is the one filled button and follow a quiet text button;
 *  the profile drawer (compact) keeps its two outlined buttons. */
export function PersonActions({ person, compact }: { person: Person; compact?: boolean }) {
  const c = useCommunity()
  const cui = useCommunityUI()
  const following = c.isFollowing(person.id)
  const sent = c.isConnected(person.id)
  const follow = (
    <button
      type="button"
      className={compact ? ui.line : `${ui.text} ${styles.follow}`}
      aria-pressed={following}
      aria-label={following ? `Following ${person.name}` : `Follow ${person.name}`}
      onClick={() => {
        c.toggleFollow(person.id)
        c.announce(following ? `Stopped following ${person.name}.` : `Following ${person.name}.`)
      }}
    >
      {following ? 'following' : 'follow'}
    </button>
  )
  const connect = (
    <button
      type="button"
      className={compact ? `${ui.line} ${sent ? ui.done : ''}` : sent ? `${ui.text} ${styles.sent}` : ui.ink}
      aria-disabled={sent}
      aria-label={sent ? `Request sent to ${person.name}` : `Connect with ${person.name}`}
      onClick={() => {
        if (sent) return
        cui.requireMe(() => {
          c.connect(person.id)
          c.announce(`Request sent to ${person.name}.`)
        })
      }}
    >
      {sent ? (compact ? 'request sent' : '✓ request sent') : 'connect'}
    </button>
  )
  return compact ? (
    <div className={styles.actionsLeft}>
      {follow}
      {connect}
    </div>
  ) : (
    <div className={styles.actions}>
      {connect}
      {follow}
    </div>
  )
}

/** "Open to collabs, freelance": one plain line for a Connect card. */
export function OpenLine({ person }: { person: Person }) {
  if (!person.open.length) return null
  const parts = person.open.map((o) => OPEN_LABEL[o].replace(/^open to /, ''))
  return <p className={styles.openLine}>Open to {parts.join(', ')}</p>
}

export function OpenChips({ person }: { person: Person }) {
  return (
    <ul className={styles.open} aria-label="Open to">
      {person.open.map((o) => (
        <li key={o}>{OPEN_LABEL[o]}</li>
      ))}
    </ul>
  )
}

/** Connect: find people by who they are, or by name, city or speciality. */
export function Connect({ circle }: { circle: CircleId }) {
  const cui = useCommunityUI()
  const [who, setWho] = useState<Who>('everyone')
  const [q, setQ] = useState('')

  const people = useMemo(() => {
    const roles = WHO.find((w) => w.id === who)!.roles
    const t = q.trim().toLowerCase()
    return PEOPLE.filter((p) => circle === 'all' || p.circles.includes(circle))
      .filter((p) => !roles.length || roles.includes(p.role))
      .filter((p) => !t || `${p.name} ${p.city} ${p.title} ${p.specialities.join(' ')}`.toLowerCase().includes(t))
  }, [who, q, circle])

  return (
    <div className={styles.connect}>
      <label className={styles.search}>
        <SearchIcon size={18} />
        <span className="visually-hidden">Search by name, city or speciality</span>
        <input type="search" placeholder="name, city or speciality" value={q} onChange={(e) => setQ(e.target.value)} />
      </label>

      <div className={styles.filters}>
        <span className="visually-hidden" id="find-people">
          Find people
        </span>
        <div className={styles.chips} role="group" aria-labelledby="find-people">
          {WHO.map((w) => (
            <button key={w.id} type="button" className={styles.filter} aria-pressed={who === w.id} onClick={() => setWho(w.id)}>
              {w.label}
            </button>
          ))}
        </div>
      </div>

      {circle !== 'all' && <p className={styles.scope}>People in {circleById(circle)?.name}</p>}

      <p className="visually-hidden" aria-live="polite">
        {people.length} {people.length === 1 ? 'person' : 'people'}
      </p>

      {people.length === 0 ? (
        <p className={styles.empty}>No one matches that yet. Try another filter.</p>
      ) : (
        <ul className={styles.grid}>
          {people.map((p) => (
            <li key={p.id} className={styles.card}>
              <div className={styles.who}>
                <Avatar name={p.name} tint={p.tint} size="md" />
                <div>
                  <h2 className={styles.name}>
                    <button type="button" onClick={() => cui.openProfile(p.id)}>
                      {p.name}
                    </button>
                    {p.verified && (
                      <span className={styles.tick} title="Verified">
                        <span aria-hidden="true"> ✓</span>
                        <span className="visually-hidden"> verified</span>
                      </span>
                    )}
                  </h2>
                  <p className={styles.role}>
                    {p.title} · {p.city}
                  </p>
                </div>
              </div>
              <ul className={styles.tags} aria-label="Specialities">
                {p.specialities.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
              <OpenLine person={p} />
              <PersonActions person={p} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
