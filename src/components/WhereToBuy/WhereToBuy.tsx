import { Link } from 'react-router-dom'
import type { Material, Seller } from '../../data/materials'
import { MODES } from '../../config/modes'
import { useMode } from '../../mode/ModeContext'
import { useSaved } from '../../saved/SavedContext'
import { useAddSample } from '../../saved/useAddSample'
import { dateText, sellerDetails, sellerPrice, sellersChecked } from '../../material/profile'
import styles from './WhereToBuy.module.css'

const SHOWN = 3

/** A short preview of the public listings: up to three seller cards. */
export function WhereToBuy({ material: m }: { material: Material }) {
  if (!m.sourcing.length) return null
  const checked = dateText(sellersChecked(m))
  return (
    <section className={styles.buy} aria-labelledby="buy-title">
      <header className={styles.head}>
        <h2 id="buy-title" className={styles.title}>
          Where to buy
        </h2>
        <p className={styles.muted}>from public listings{checked && `, checked ${checked}`}</p>
      </header>
      <ul className={styles.cards}>
        {m.sourcing.slice(0, SHOWN).map((s, i) => (
          <li key={i}>
            <SellerCard seller={s} material={m} />
          </li>
        ))}
      </ul>
      {m.sourcing.length > 0 && (
        <Link to={`/material/${m.id}/sellers`} className={styles.all}>
          see all sellers <span aria-hidden="true">→</span>
        </Link>
      )}
    </section>
  )
}

function SellerCard({ seller: s, material: m }: { seller: Seller; material: Material }) {
  const details = sellerDetails(s)
  const { mode } = useMode()
  const { inBag } = useSaved()
  const addSample = useAddSample()
  const added = inBag(m.id, s.seller, s.product)

  const sample = (
    <button
      key="sample"
      type="button"
      className={styles.action}
      aria-pressed={added}
      onClick={(e) => addSample(m.id, s, e.currentTarget)}
    >
      {added ? 'In your bag' : 'Add sample'}
      {!added && <span className={styles.hint}> 0.5–2 m</span>}
    </button>
  )
  const quote = (
    <Link
      key="quote"
      className={styles.action}
      to={`/chat?material=${encodeURIComponent(m.id)}&seller=${encodeURIComponent(s.seller)}`}
    >
      Ask for a quote
    </Link>
  )
  // the mode decides which comes first (config/modes.ts)
  const [first, second] = MODES[mode].primaryAction === 'sample' ? [sample, quote] : [quote, sample]

  return (
    <div className={styles.card}>
      <h3 className={styles.seller}>{s.seller}</h3>
      <p className={styles.where}>{s.where}</p>
      <p className={styles.product}>{s.product}</p>
      {details && <p className={styles.details}>{details}</p>}
      <p className={styles.price}>{sellerPrice(s)}</p>
      {s.note && <p className={styles.note}>{s.note}</p>}
      <div className={styles.actions}>
        <span className={styles.primary}>{first}</span>
        <span className={styles.secondary}>{second}</span>
      </div>
      {s.url && (
        <a className={styles.open} href={s.url} target="_blank" rel="noopener noreferrer">
          view original listing <span aria-hidden="true">↗</span>
          <span className="visually-hidden"> (opens in a new tab)</span>
        </a>
      )}
    </div>
  )
}
