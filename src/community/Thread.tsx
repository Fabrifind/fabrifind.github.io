import { useId, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useCommunity } from './CommunityContext'
import { ME_ID } from './me'
import type { Reply } from './seed'
import { useCommunityUI } from './ui'
import { MAX_DEPTH, buildTree, timeAgo, type ReplyNode } from './util'
import { Avatar, RoleBadge, VerifiedBadge } from './components/Bits'
import { PostCard, UsefulButton } from './components/PostCard'
import ui from './components/ui.module.css'
import styles from './Thread.module.css'

/** A reply field with its button; used at the bottom of a thread and under a reply. */
function ReplyBox({
  label,
  initial = '',
  onSend,
  onCancel,
  autoFocus,
}: {
  label: string
  initial?: string
  /** call `clear` once the reply is really posted */
  onSend: (text: string, clear: () => void) => void
  onCancel?: () => void
  autoFocus?: boolean
}) {
  const id = useId()
  const [text, setText] = useState(initial)
  const field = useRef<HTMLTextAreaElement>(null)
  return (
    <form
      className={`${ui.card} ${styles.box}`}
      onSubmit={(e) => {
        e.preventDefault()
        if (!text.trim()) return field.current?.focus()
        onSend(text.trim(), () => setText(''))
      }}
    >
      <label htmlFor={id} className="visually-hidden">
        {label}
      </label>
      <textarea
        id={id}
        ref={field}
        className={styles.input}
        rows={1}
        placeholder="Write a reply…"
        value={text}
        maxLength={2000}
        autoFocus={autoFocus}
        onChange={(e) => {
          setText(e.target.value)
          const el = e.target
          el.style.height = 'auto'
          el.style.height = `${Math.min(el.scrollHeight, 200)}px`
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && onCancel) {
            e.stopPropagation()
            onCancel()
          }
        }}
      />
      <div className={styles.boxActions}>
        {onCancel && (
          <button type="button" className={ui.text} onClick={onCancel}>
            cancel
          </button>
        )}
        <button type="submit" className={ui.ink}>
          reply
        </button>
      </div>
    </form>
  )
}

function ReplyItem({ node, postId, asker, isQuestion }: { node: ReplyNode<Reply>; postId: string; asker: boolean; isQuestion: boolean }) {
  const c = useCommunity()
  const cui = useCommunityUI()
  const [replying, setReplying] = useState(false)
  const author = c.authorOf(node)
  const helpful = c.helpfulReply(postId) === node.id
  const mine = node.authorId === ME_ID

  const send = (text: string, clear: () => void) =>
    cui.requireMe(() => {
      // three levels at most: a reply to the third level sits beside it
      const parent = node.depth >= MAX_DEPTH ? node.parentId : node.id
      const r = c.addReply(postId, parent, text)
      if (r) {
        clear()
        setReplying(false)
        c.announce(`Your reply to ${author.name} is posted.`)
      }
    })

  return (
    <li className={styles.item}>
      <article className={`${styles.reply} ${helpful ? styles.helpful : ''}`} aria-label={`Reply from ${author.name}`}>
        <p className={styles.meta}>
          <Avatar name={author.name} tint={author.tint} />
          {mine ? (
            <span className={styles.name}>{author.name} (you)</span>
          ) : (
            <button type="button" className={styles.name} onClick={() => cui.openProfile(author.id)}>
              {author.name}
            </button>
          )}
          <RoleBadge role={author.role} />
          {author.verified && <VerifiedBadge />}
          <span className={styles.where}>
            {author.city && `${author.city} · `}
            <time dateTime={new Date(node.at).toISOString()}>{timeAgo(node.at)}</time>
          </span>
          {helpful && <span className={styles.helpfulTag}>✓ helpful, says the asker</span>}
        </p>
        <p className={styles.text}>{node.text}</p>
        <div className={styles.actions}>
          <UsefulButton small id={node.id} count={c.usefulCount(node)} voted={c.voted(node.id)} onToggle={() => c.toggleVote(node.id)} />
          <button type="button" className={ui.text} aria-expanded={replying} onClick={() => setReplying((v) => !v)}>
            reply
          </button>
          {asker && isQuestion && !mine && (
            <button type="button" className={ui.text} aria-pressed={helpful} onClick={() => c.markHelpful(postId, node.id)}>
              {helpful ? 'helpful ✓' : 'mark helpful'}
            </button>
          )}
        </div>
      </article>
      {replying && (
        <div className={styles.inline}>
          <ReplyBox
            autoFocus
            label={`Reply to ${author.name}`}
            initial={node.depth >= MAX_DEPTH ? `@${author.name} ` : ''}
            onSend={send}
            onCancel={() => setReplying(false)}
          />
        </div>
      )}
      {node.children.length > 0 && <ReplyList nodes={node.children} postId={postId} asker={asker} isQuestion={isQuestion} />}
    </li>
  )
}

function ReplyList(props: { nodes: ReplyNode<Reply>[]; postId: string; asker: boolean; isQuestion: boolean }) {
  return (
    <ul className={styles.list}>
      {props.nodes.map((n) => (
        <ReplyItem key={n.id} node={n} postId={props.postId} asker={props.asker} isQuestion={props.isQuestion} />
      ))}
    </ul>
  )
}

/** /community/post/:id: the whole post, then its replies joined by stitched lines. */
export function Thread({ id }: { id: string }) {
  const c = useCommunity()
  const cui = useCommunityUI()
  const navigate = useNavigate()
  const post = c.posts.find((p) => p.id === id)
  const replies = c.repliesFor(id)
  const tree = useMemo(() => buildTree(replies), [replies])

  const back = () => {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0
    if (idx > 0) navigate(-1)
    else navigate('/community')
  }

  if (!post)
    return (
      <div className={styles.missing}>
        <p>This post isn’t here any more.</p>
        <Link to="/community">← back to stories</Link>
      </div>
    )

  const asker = post.authorId === ME_ID
  const isQuestion = post.type === 'question'

  return (
    <div className={styles.thread}>
      <button type="button" className={styles.back} onClick={back}>
        <span aria-hidden="true">←</span> back to stories
      </button>

      <PostCard post={post} full />

      <section aria-label={`${replies.length} ${replies.length === 1 ? 'reply' : 'replies'}`} className={styles.replies}>
        {tree.length > 0 ? (
          <ReplyList nodes={tree} postId={post.id} asker={asker} isQuestion={isQuestion} />
        ) : (
          <p className={styles.none}>No replies yet. Share what you know.</p>
        )}
      </section>

      <div className={styles.bottom}>
        <ReplyBox
          label={`Reply to “${post.title}”`}
          onSend={(text, clear) =>
            cui.requireMe(() => {
              if (c.addReply(post.id, null, text)) {
                clear()
                c.announce('Your reply is posted.')
              }
            })
          }
        />
      </div>
    </div>
  )
}
