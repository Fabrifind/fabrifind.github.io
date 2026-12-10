import { Link } from 'react-router-dom'
import { useCommunity } from './CommunityContext'
import { MENTORS, circleById, personById, typeLabel } from './seed'
import { useCommunityUI } from './ui'
import { timeAgo } from './util'
import { Avatar, RoleBadge, VerifiedBadge } from './components/Bits'
import { Modal } from './components/Modal'
import { OpenChips, PersonActions } from './Connect'
import ui from './components/ui.module.css'
import styles from './ProfileDrawer.module.css'

/** A simple profile: bio, specialities, circles, recent posts; follow · connect · message. */
export function ProfileDrawer({ id, onClose }: { id: string; onClose: () => void }) {
  const c = useCommunity()
  const cui = useCommunityUI()
  const p = personById(id)
  if (!p) return null
  const posts = c.posts.filter((x) => x.authorId === p.id).sort((a, b) => b.at - a.at).slice(0, 4)
  const mentor = MENTORS.some((m) => m.personId === p.id)

  return (
    <Modal labelledBy="profile-name" onClose={onClose} variant="drawer">
      <div className={styles.head}>
        <Avatar name={p.name} tint={p.tint} size="lg" />
        <div>
          <h2 id="profile-name" className={styles.name}>
            {p.name}
          </h2>
          <p className={styles.role}>
            {p.title} · {p.city}
          </p>
          <p className={styles.badges}>
            <RoleBadge role={p.role} />
            {p.verified && <VerifiedBadge />}
          </p>
        </div>
      </div>

      <p className={styles.bio}>{p.bio}</p>

      <PersonActions person={p} compact />
      <div className={styles.links}>
        <Link className={ui.ink} to={`/chat?person=${encodeURIComponent(p.id)}`}>
          message
        </Link>
        {mentor && (
          <button
            type="button"
            className={ui.text}
            onClick={() => {
              onClose()
              cui.goTab('mentors')
            }}
          >
            request a mentor session →
          </button>
        )}
      </div>

      <h3 className={ui.label}>Specialities</h3>
      <ul className={styles.tags}>
        {p.specialities.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ul>
      <OpenChips person={p} />

      <h3 className={ui.label}>Circles</h3>
      <ul className={styles.circles}>
        {p.circles.map((cid) => {
          const x = circleById(cid)
          return x ? (
            <li key={cid} style={{ ['--edge' as string]: x.colour }}>
              {x.name}
            </li>
          ) : null
        })}
      </ul>

      <h3 className={ui.label}>Recent posts</h3>
      {posts.length ? (
        <ul className={styles.posts}>
          {posts.map((x) => (
            <li key={x.id}>
              <Link to={`/community/post/${x.id}`} onClick={onClose}>
                {x.title}
              </Link>
              <span>
                {typeLabel(x.type)} · {timeAgo(x.at)}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.none}>No posts yet.</p>
      )}
      <p className={styles.fine}>Example profile: this person and their verified role are part of the demo.</p>
    </Modal>
  )
}
