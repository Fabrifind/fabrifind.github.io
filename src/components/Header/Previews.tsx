import { heroPhotoUrl } from '../../fabric/texture'
import { PEOPLE, SEED_POSTS, typeLabel } from '../../community/seed'
import styles from './Header.module.css'

/*
 * The small preview drawn in each header dropdown. Real content from the site:
 * library photos, the first two Community posts, an Ask Fabrifind example answer.
 */

export function LibraryPreview() {
  const ids = ['linen', 'tencel', 'eri-silk']
  return (
    <div className={styles.fan} aria-hidden="true">
      {ids.map((id, i) => (
        <span key={id} className={styles.fanCard} style={{ rotate: `${(i - 1) * 11}deg`, zIndex: i === 1 ? 2 : 1 }}>
          <img src={heroPhotoUrl(id)} alt="" />
        </span>
      ))}
    </div>
  )
}

export function TryOnPreview() {
  return (
    <div className={styles.dress} aria-hidden="true">
      <svg viewBox="0 0 120 120" width="96" height="96">
        <defs>
          <clipPath id="tryon-dress-clip">
            {/* a simple sleeveless A-line dress */}
            <path d="M47 10c3 5 8 7 13 7s10-2 13-7l7 4-4 20c-1 4 0 7 2 10l18 62c1 3-1 5-4 5H25c-3 0-5-2-4-5l18-62c2-3 3-6 2-10l-4-20Z" />
          </clipPath>
        </defs>
        <image href={heroPhotoUrl('tencel')} x="0" y="0" width="120" height="120" preserveAspectRatio="xMidYMid slice" clipPath="url(#tryon-dress-clip)" />
        <path
          d="M47 10c3 5 8 7 13 7s10-2 13-7l7 4-4 20c-1 4 0 7 2 10l18 62c1 3-1 5-4 5H25c-3 0-5-2-4-5l18-62c2-3 3-6 2-10l-4-20Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.2"
        />
      </svg>
    </div>
  )
}

export function CommunityPreview() {
  const posts = SEED_POSTS.slice(0, 2).map((p) => ({ ...p, author: PEOPLE.find((x) => x.id === p.authorId) }))
  return (
    <div className={styles.posts} aria-hidden="true">
      {posts.map((p, i) => (
        <span key={p.id} className={`${styles.post} ${i ? styles.postBack : ''}`}>
          <span className={styles.postMeta}>
            {p.author?.name ?? 'Member'} · {typeLabel(p.type)}
          </span>
          <span className={styles.postTitle}>{p.title}</span>
        </span>
      ))}
    </div>
  )
}

export function AskPreview() {
  return (
    <div className={styles.qa} aria-hidden="true">
      <span className={styles.qaQ}>What about hemp for a summer shirt?</span>
      <span className={styles.qaA}>
        Good if you like a crisp hand that softens with washing <sup>1</sup>. It creases easily, so pre-wash your
        sample <sup>2</sup>.
      </span>
    </div>
  )
}
