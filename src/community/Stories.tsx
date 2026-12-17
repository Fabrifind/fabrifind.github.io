import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useCommunity } from './CommunityContext'
import { useMe } from './me'
import { circleById, type CircleId } from './seed'
import { SORTS, isSort, type Sort } from './util'
import { Avatar } from './components/Bits'
import { PostCard } from './components/PostCard'
import { PostForm } from './components/PostForm'
import ui from './components/ui.module.css'
import styles from './Stories.module.css'

/** The feed: a composer, Popular · New · Unanswered, and the posts of the active circle. */
export function Stories({ circle }: { circle: CircleId }) {
  const c = useCommunity()
  const me = useMe()
  const [params, setParams] = useSearchParams()
  const sort: Sort = isSort(params.get('sort')) ? (params.get('sort') as Sort) : 'popular'
  // ?ask=…: "Ask the community" from Ask Fabrifind, with the description filled in
  const [asked] = useState(() => params.get('ask')?.trim().slice(0, 2000) || null)
  const [composing, setComposing] = useState(!!asked)
  useEffect(() => {
    if (!params.has('ask')) return
    const next = new URLSearchParams(params)
    next.delete('ask')
    setParams(next, { replace: true })
  }, [params, setParams])

  const setSort = (s: Sort) => {
    const next = new URLSearchParams(params)
    if (s === 'popular') next.delete('sort')
    else next.set('sort', s)
    setParams(next, { replace: true })
  }

  const posts = useMemo(() => {
    let list = c.posts.filter((p) => circle === 'all' || p.circle === circle)
    if (sort === 'unanswered') {
      list = list.filter((p) => c.replyCount(p.id) === 0 || (p.type === 'question' && !c.helpfulReply(p.id)))
      return list.sort((a, b) => b.at - a.at)
    }
    if (sort === 'new') return list.sort((a, b) => b.at - a.at)
    return list.sort((a, b) => c.usefulCount(b) - c.usefulCount(a) || b.at - a.at)
  }, [c, circle, sort])

  const onPosted = (_id: string, postCircle: CircleId) => {
    setComposing(false)
    // show it at the top: newest first, and in its circle if the feed was filtered to another one
    const next = new URLSearchParams(params)
    next.set('sort', 'new')
    if (circle !== 'all' && circle !== postCircle) next.set('circle', postCircle)
    setParams(next, { replace: true })
    c.announce('Your post is up, at the top of New.')
    c.showToast('Posted')
  }

  return (
    <div className={styles.stories}>
      <div className={styles.composer}>
        <Avatar name={me?.name ?? 'You'} tint="rose" size="md" />
        <button type="button" className={styles.prompt} onClick={() => setComposing(true)}>
          Share a story, ask a question, post a tip…
        </button>
        <button type="button" className={ui.ink} onClick={() => setComposing(true)}>
          post
        </button>
      </div>

      <div className={styles.sorts} role="group" aria-label="Sort posts">
        {SORTS.map((s) => (
          <button key={s.id} type="button" className={styles.sort} aria-pressed={sort === s.id} onClick={() => setSort(s.id)}>
            {s.label}
          </button>
        ))}
      </div>

      {posts.length === 0 ? (
        <p className={styles.empty}>
          {sort === 'unanswered' ? 'Everything here has an answer.' : `Nothing in ${circleById(circle)?.name ?? 'this circle'} yet.`} Be the first to post.
        </p>
      ) : (
        <ol className={styles.feed} aria-label="Posts">
          {posts.map((p) => (
            <li key={p.id}>
              <PostCard post={p} />
            </li>
          ))}
        </ol>
      )}

      {composing && (
        <PostForm
          circle={circle}
          onClose={() => setComposing(false)}
          onPosted={onPosted}
          initial={asked ? { type: 'question', title: 'What fabric is this?', text: asked } : undefined}
        />
      )}
    </div>
  )
}
