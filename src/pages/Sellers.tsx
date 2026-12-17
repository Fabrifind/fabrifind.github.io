import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { byId, type Material, type Seller } from '../data/materials'
import { MODES } from '../config/modes'
import { useMode } from '../mode/ModeContext'
import { useSaved } from '../saved/SavedContext'
import { useAddSample } from '../saved/useAddSample'
import { FabricSwatch } from '../components/FabricSwatch/FabricSwatch'
import {
  cutMetres,
  dateText,
  inrText,
  packMetres,
  sellerName,
  sellersChecked,
  sellerValue,
  sellsPieces,
} from '../material/profile'
import { ComingNext } from './ComingNext'
import styles from './Sellers.module.css'

type Sort = 'price' | 'cut' | 'listed'
const SORTS: { key: Sort; label: string }[] = [
  { key: 'price', label: 'lowest price' },
  { key: 'cut', label: 'smallest cut' },
  { key: 'listed', label: 'listed order' },
]

/** nulls last, otherwise ascending; ties keep listed order */
const byNumber = (f: (s: Seller) => number | null) => (a: Seller, b: Seller) => {
  const x = f(a)
  const y = f(b)
  if (x == null && y == null) return 0
  if (x == null) return 1
  if (y == null) return -1
  return x - y
}

const chatUrl = (m: Material, s: Seller) =>
  `/chat?material=${encodeURIComponent(m.id)}&seller=${encodeURIComponent(s.seller)}`

/** /material/:id/sellers: every public listing for one material. */
export function SellersPage() {
  const { id = '' } = useParams()
  const m = byId(id)
  const { bag } = useSaved()
  const [sort, setSort] = useState<Sort>('listed')
  const [announce, setAnnounce] = useState('')

  const sellers = useMemo(() => {
    if (!m) return []
    const list = [...m.sourcing]
    if (sort === 'price') list.sort(byNumber((s) => s.priceINRPerMetre))
    if (sort === 'cut') list.sort(byNumber((s) => packMetres(s) ?? cutMetres(s)))
    return list
  }, [m, sort])

  if (!m) return <ComingNext title="Lost a thread" />

  const checked = dateText(sellersChecked(m))
  const n = m.sourcing.length

  return (
    <article className={styles.page} aria-labelledby="sellers-title">
      <nav className={styles.crumbs} aria-label="Breadcrumb">
        <Link to={`/material/${m.id}`} className={styles.back}>
          ← back to {m.name}
        </Link>
        <ol>
          <li>
            <Link to="/library">Swatch Library</Link>
          </li>
          <li>
            <Link to={`/library?family=${encodeURIComponent(m.family)}`}>{m.family}</Link>
          </li>
          <li>
            <Link to={`/material/${m.id}`}>{m.name}</Link>
          </li>
          <li aria-current="page">Sellers</li>
        </ol>
      </nav>

      <header className={styles.head}>
        <FabricSwatch id={m.id} pinked={false} className={styles.photo} />
        <div>
          <h1 id="sellers-title" className={styles.title}>
            Where to get {m.name}
          </h1>
          <p className={styles.sub}>
            {n} {n === 1 ? 'seller' : 'sellers'} from public listings{checked && ` · checked ${checked}`}
          </p>
        </div>
      </header>

      <aside className={styles.why}>
        <span className={styles.whyLabel}>Why prices differ</span>
        <p>
          Cheaper listings are often blends, or don’t list GSM and width. Compare the composition, weight and smallest
          cut before you choose.
        </p>
      </aside>

      {n > 1 && (
        <div className={styles.sort} role="group" aria-label="Sort sellers">
          <span className={styles.sortLabel}>sort</span>
          {SORTS.map((s) => (
            <button
              key={s.key}
              type="button"
              className={styles.chip}
              aria-pressed={sort === s.key}
              onClick={() => setSort(s.key)}
            >
              {s.label}
            </button>
          ))}
        </div>
      )}

      {n ? (
        <ul className={styles.grid} data-n={Math.min(n, 3)}>
          {sellers.map((s) => (
            <li key={`${s.seller}|${s.product}`}>
              <SellerCard material={m} seller={s} onAdd={setAnnounce} />
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.sub}>No public listings yet.</p>
      )}

      <Link to="/sample-bag" className={styles.bagLink}>
        your sample bag ({bag.length}) <span aria-hidden="true">→</span>
      </Link>
      <p className="visually-hidden" aria-live="polite">
        {announce}
      </p>
    </article>
  )
}

function SellerCard({ material: m, seller: s, onAdd }: { material: Material; seller: Seller; onAdd: (msg: string) => void }) {
  const { mode } = useMode()
  const { bag, inBag } = useSaved()
  const addSample = useAddSample()
  const pieces = sellsPieces(s)
  const name = sellerName(s.seller)
  // two listings from one seller: say which one ("… from Herbal Fab (GOTS organic cotton 100 GSM)")
  const twin = m.sourcing.filter((x) => x.seller === s.seller).length > 1
  const who = twin ? `${name} (${s.product})` : name
  const added = inBag(m.id, s.seller, s.product)

  const rows: [string, string][] = [
    ['product', s.product],
    ['gsm', sellerValue(s.gsm)],
    ['width', sellerValue(s.width)],
    ['smallest cut', sellerValue(s.smallestCut)],
    ['moq', sellerValue(s.moq)],
  ]

  const sample = pieces ? (
    <Link key="sample" to={chatUrl(m, s)} className={styles.btn} aria-label={`Contact ${name}, maker of ${m.name}`}>
      contact maker
    </Link>
  ) : (
    <button
      key="sample"
      type="button"
      className={`${styles.btn} ${added ? styles.added : ''}`}
      aria-pressed={added}
      aria-label={
        added ? `${m.name} sample from ${who} is in your bag` : `Add ${m.name} sample from ${who} to bag`
      }
      onClick={(e) => {
        if (!addSample(m.id, s, e.currentTarget)) return
        onAdd(`${m.name} sample from ${name} added. ${bag.length + 1} in your sample bag.`)
      }}
    >
      {added ? 'In your bag' : 'Add sample'}
    </button>
  )
  const quote = (
    <Link key="quote" to={chatUrl(m, s)} className={styles.btn} aria-label={`Ask ${who} for a quote on ${m.name}`}>
      ask for a quote
    </Link>
  )
  // the mode decides which comes first (config/modes.ts); "contact maker" takes the sample button's place
  const sampleFirst = MODES[mode].primaryAction === 'sample'
  const [first, second] = sampleFirst ? [sample, quote] : [quote, sample]

  return (
    <div className={styles.card}>
      <p className={styles.label}>Seller</p>
      <div className={styles.nameRow}>
        <h2 className={styles.name}>{name}</h2>
        <p className={styles.price}>
          {s.priceINRPerMetre != null ? (
            <>
              {inrText(s.priceINRPerMetre)}
              <small> / {pieces ? 'piece' : 'm'}</small>
            </>
          ) : (
            <span className={styles.onRequest}>price on request</span>
          )}
        </p>
      </div>
      <p className={styles.where}>{s.where}</p>

      <dl className={styles.rows}>
        {rows.map(([k, v]) => (
          <div key={k} className={styles.row}>
            <dt>[{k}]</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>

      {pieces && <p className={styles.pieces}>sold as finished pieces, not by the metre</p>}
      {s.note && <p className={styles.note}>{s.note}</p>}

      <div className={styles.actions}>
        <span className={styles.primary}>{first}</span>
        <span className={styles.secondary}>{second}</span>
      </div>
      {s.url && (
        <a className={styles.open} href={s.url} target="_blank" rel="noopener noreferrer">
          View original listing <span aria-hidden="true">↗</span>
          <span className="visually-hidden"> (opens in a new tab)</span>
        </a>
      )}
    </div>
  )
}
