import { useNavigate } from 'react-router-dom'
import type { KeyboardEvent, MouseEvent } from 'react'
import { useCommunity } from '../CommunityContext'
import { ME_ID } from '../me'
import { ROLE_BADGE, circleById, typeLabel, type Post } from '../seed'
import { useCommunityUI } from '../ui'
import { postLink, preview, timeAgo } from '../util'
import { Avatar, MaterialChip } from './Bits'
import styles from './PostCard.module.css'

export const ReplyIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 5.5h16a1 1 0 0 1 1 1V16a1 1 0 0 1-1 1h-9l-4.5 3.5V17H4a1 1 0 0 1-1-1V6.5a1 1 0 0 1 1-1Z" />
  </svg>
)

/** The round ↑ and its count. Only "useful": there are no downvotes. */
export function UsefulButton({ id, count, voted, onToggle, small }: { id: string; count: number; voted: boolean; onToggle: () => void; small?: boolean }) {
  return (
    <button
      type="button"
      className={`${small ? styles.usefulSmall : styles.useful} ${voted ? styles.voted : ''}`}
      aria-pressed={voted}
      aria-label={`Useful, ${count} ${count === 1 ? 'person' : 'people'}`}
      data-id={id}
      onClick={(e) => {
        e.stopPropagation()
        onToggle()
      }}
    >
      <span className={styles.arrow} aria-hidden="true">
        ↑
      </span>
      {small ? (
        <span aria-hidden="true">{count} useful</span>
      ) : (
        <span className={styles.count} aria-hidden="true">
          {count}
        </span>
      )}
    </button>
  )
}

type Props = { post: Post; full?: boolean }

/** A post on the feed (click or Enter opens the thread), or in full at the top of a thread. */
export function PostCard({ post, full = false }: Props) {
  const c = useCommunity()
  const ui = useCommunityUI()
  const navigate = useNavigate()
  const author = c.authorOf(post)
  const circle = circleById(post.circle)
  const titleId = `post-title-${post.id}`
  const replies = c.replyCount(post.id)
  const answered = post.type === 'question' && !!c.helpfulReply(post.id)
  const saved = c.isSaved(post.id)

  const open = () => navigate(`/community/post/${post.id}`)
  const onClick = (e: MouseEvent) => {
    if (full) return
    // links and buttons inside the card do their own thing
    if ((e.target as HTMLElement).closest('a, button')) return
    if (window.getSelection()?.toString()) return
    open()
  }
  const onKey = (e: KeyboardEvent) => {
    if (!full && e.key === 'Enter' && e.target === e.currentTarget) open()
  }

  const share = async () => {
    const link = postLink(post.id)
    try {
      await navigator.clipboard.writeText(link)
      c.showToast('Link copied')
    } catch {
      c.showToast(link)
    }
  }

  const paragraphs = full ? post.text.split('\n\n') : [preview(post)]

  return (
    <article
      className={`${styles.card} ${full ? styles.full : styles.clickable}`}
      aria-labelledby={titleId}
      tabIndex={full ? undefined : 0}
      onClick={onClick}
      onKeyDown={onKey}
    >
      {/* one quiet line: who, their role, when (the city only on the full post) */}
      <p className={styles.meta}>
        <Avatar name={author.name} tint={author.tint} />
        {author.id === ME_ID ? (
          <span className={styles.author}>{author.name} (you)</span>
        ) : (
          <button type="button" className={styles.author} onClick={() => ui.openProfile(author.id)}>
            {author.name}
          </button>
        )}
        {author.verified && (
          <span className={styles.tick} title="Verified">
            <span aria-hidden="true">✓</span>
            <span className="visually-hidden">verified</span>
          </span>
        )}
        <span className={styles.quiet}>
          {ROLE_BADGE[author.role]}
          <span aria-hidden="true"> · </span>
          {full && author.city && `${author.city} · `}
          <time dateTime={new Date(post.at).toISOString()}>{timeAgo(post.at)}</time>
        </span>
      </p>

      <h2 id={titleId} className={styles.title}>
        {post.title}
      </h2>

      <div className={`${styles.text} ${full ? '' : styles.clamp}`}>
        {paragraphs.map((t, i) => (
          <p key={i}>{t}</p>
        ))}
      </div>

      {post.image && (
        <img
          className={`${styles.image} ${full ? styles.imageFull : ''}`}
          src={post.image}
          alt={post.imageAlt ?? ''}
          loading="lazy"
        />
      )}

      {post.materials.length > 0 && (
        <div className={styles.tags}>
          {post.materials.map((id) => (
            <MaterialChip key={id} id={id} />
          ))}
        </div>
      )}

      {post.source && (
        <p className={styles.source}>
          <span className={styles.quiet}>
            <span aria-hidden="true">✓ </span>sourced:
          </span>
          <a href={post.source.url} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>
            {post.source.label}
            <span aria-hidden="true"> ↗</span>
            <span className="visually-hidden"> (opens in a new tab)</span>
          </a>
        </p>
      )}

      <div className={styles.footer}>
        <div className={styles.actions}>
          <UsefulButton id={post.id} count={c.usefulCount(post)} voted={c.voted(post.id)} onToggle={() => c.toggleVote(post.id)} />
          {full ? (
            <span className={styles.foot}>
              <ReplyIcon /> {replies} {replies === 1 ? 'reply' : 'replies'}
            </span>
          ) : (
            <button type="button" className={styles.foot} onClick={open}>
              <ReplyIcon /> {replies} {replies === 1 ? 'reply' : 'replies'}
            </button>
          )}
          <button type="button" className={styles.foot} aria-pressed={saved} onClick={() => c.toggleSave(post.id)}>
            {saved ? 'saved' : 'save'}
          </button>
          <button type="button" className={styles.foot} onClick={share}>
            share
          </button>
        </div>
        <p className={styles.kind}>
          {typeLabel(post.type)}
          {answered && ', answered'}
          <span aria-hidden="true"> · </span>
          {circle?.name}
        </p>
      </div>
    </article>
  )
}
