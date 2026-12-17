import { Link } from 'react-router-dom'
import { byId, priceText, type Material } from '../data/materials'
import { smallestShort } from '../material/profile'
import { useHeart } from '../saved/useHeart'
import { FabricSwatch } from '../components/FabricSwatch/FabricSwatch'
import { AddSample } from '../components/AddSample/AddSample'
import { HeartIcon } from '../components/icons/icons'
import type { FabricPick, LocalExtra } from './local/engine'
import { shortName } from './local/engine'
import styles from '../pages/AskFabrifind.module.css'

/** One fabric in a chat answer: swatch, name, why it fits, price, smallest cut, heart and "Add sample". */
function FabricCard({ pick, m }: { pick: FabricPick; m: Material }) {
  const heart = useHeart(m)
  const cut = smallestShort(m)
  return (
    <li className={styles.fabric}>
      <Link to={`/material/${m.id}`} className={styles.fabricSwatch} tabIndex={-1} aria-hidden="true">
        <FabricSwatch id={m.id} pinked={false} />
      </Link>
      <div className={styles.fabricBody}>
        <div className={styles.fabricHead}>
          <Link to={`/material/${m.id}`} className={styles.fabricName}>
            {shortName(m)}
          </Link>
          <button
            type="button"
            className={styles.fabricHeart}
            aria-pressed={heart.saved}
            aria-label={heart.label}
            onClick={heart.toggle}
          >
            <HeartIcon size={17} filled={heart.saved} />
          </button>
        </div>
        <p className={styles.fabricWhy}>{pick.why}</p>
        {pick.compromise && <p className={styles.fabricTrade}>Compromise: {pick.compromise.charAt(0).toLowerCase() + pick.compromise.slice(1)}</p>}
        <p className={styles.fabricFacts}>
          <span>{priceText(m)}</span>
          {cut && <span>smallest cut {cut}</span>}
        </p>
        <div className={styles.fabricAdd}>
          <AddSample material={m} />
        </div>
      </div>
    </li>
  )
}

/** "I read: …" and the fabric cards, above the answer text. */
export function LocalTop({ extra }: { extra: LocalExtra }) {
  if (!extra.read?.length) return null
  return (
    <p className={styles.read}>
      <span className={styles.readLabel}>I read:</span> {extra.read.join(', ')}
    </p>
  )
}

/** Fabric cards and the links under them. `onAsk` sends a question in this conversation. */
export function LocalCards({ extra, onAsk }: { extra: LocalExtra; onAsk: (q: string) => void }) {
  const picks = (extra.fabrics ?? []).map((p) => ({ p, m: byId(p.id) })).filter((x): x is { p: FabricPick; m: Material } => !!x.m)
  const compareLink = extra.compareIds && extra.compareIds.length > 1 ? `/compare?ids=${extra.compareIds.join(',')}` : null
  return (
    <>
      {picks.length > 0 && (
        <ul className={styles.fabrics} data-count={picks.length} aria-label="Fabrics from the library">
          {picks.map(({ p, m }) => (
            <FabricCard key={m.id} pick={p} m={m} />
          ))}
        </ul>
      )}
      {(extra.more || compareLink || extra.help) && (
        <p className={styles.moreLinks}>
          {extra.more?.compare && (
            <button type="button" className={styles.moreLink} onClick={() => onAsk('Compare these')}>
              Compare these
            </button>
          )}
          {extra.more?.seeAll && (
            <Link to={extra.more.seeAll} className={styles.moreLink}>
              See every match <span aria-hidden="true">→</span>
            </Link>
          )}
          {compareLink && (
            <Link to={compareLink} className={styles.moreLink}>
              Open side by side <span aria-hidden="true">→</span>
            </Link>
          )}
          {extra.help && (
            <>
              <Link to="/community?tab=mentors" className={styles.moreLink}>
                Ask a mentor <span aria-hidden="true">→</span>
              </Link>
              <Link to="/community" className={styles.moreLink}>
                Ask the community <span aria-hidden="true">→</span>
              </Link>
            </>
          )}
        </p>
      )}
    </>
  )
}
