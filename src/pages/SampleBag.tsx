import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { byId, type Seller } from '../data/materials'
import { sellerOf, useSaved, type BagItem, type SentRequest } from '../saved/SavedContext'
import { CONFIRM, samplePrice, sampleSize, sellerCity } from '../saved/sample'
import { useProjects } from '../projects/ProjectsContext'
import { FabricSwatch } from '../components/FabricSwatch/FabricSwatch'
import { AddSample } from '../components/AddSample/AddSample'
import { inrText, sellerName } from '../material/profile'
import styles from './SampleBag.module.css'

const UNDO_MS = 6000
const STATUS: Record<SentRequest['status'], string> = {
  requested: 'Waiting for seller',
  replied: 'Seller replied',
  posted: 'Posted',
  arrived: 'Arrived',
}
const FROM_WISHLIST = 4

const plural = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`
const countLine = (samples: number, sellers: number) => `${plural(samples, 'sample')} from ${plural(sellers, 'seller')}`
const dayText = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

/** One sample, with only what the listing data says. */
type Line = {
  key: string
  item: BagItem
  name: string
  /** the listing's product name, shown when one seller has two listings of the material */
  product: string | null
  size: string | null
  price: number | null
  /** the listing's ₹ / m, shown when the sample price can't be worked out */
  perMetre: number | null
}
type Group = { seller: string; name: string; city: string | null; lines: Line[] }

function toLines(items: BagItem[]): Line[] {
  return items.map((item) => {
    const s: Seller | undefined = sellerOf(item)
    const m = byId(item.materialId)
    const twin = (m?.sourcing ?? []).filter((x) => x.seller === item.seller).length > 1
    return {
      key: `${item.materialId}|${item.seller}|${item.product}`,
      item,
      name: m?.name ?? item.materialId,
      product: twin ? item.product : null,
      size: sampleSize(s),
      price: samplePrice(s),
      perMetre: s?.priceINRPerMetre ?? null,
    }
  })
}

function toGroups(lines: Line[]): Group[] {
  const map = new Map<string, Line[]>()
  for (const l of lines) map.set(l.item.seller, [...(map.get(l.item.seller) ?? []), l])
  return [...map].map(([seller, ls]) => ({
    seller,
    name: sellerName(seller),
    city: sellerCity(sellerOf(ls[0].item)),
    lines: ls,
  }))
}

/* ─────────────────────────── page ─────────────────────────── */

/** /sample-bag: samples to touch before buying, grouped by seller, then requested in one go (prototype: no payment). */
export function SampleBagPage() {
  const { bag, sent, sendBag } = useSaved()
  const [note, setNote] = useState('')
  /** the request just made on this visit: shown as the confirmation at the top */
  const [justSent, setJustSent] = useState<SentRequest | null>(null)

  // always open at the top of the page
  useLayoutEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  const lines = useMemo(() => toLines(bag), [bag])
  const groups = useMemo(() => toGroups(lines), [lines])
  // newest first
  const earlier = useMemo(() => sent.filter((r) => r.id !== justSent?.id).sort((a, b) => b.sentAt.localeCompare(a.sentAt)), [sent, justSent])

  const request = () => {
    const req = sendBag({ deliverTo: '', note: note.trim() })
    if (!req) return
    setJustSent(req)
    setNote('')
    window.scrollTo(0, 0)
  }

  return (
    <article className={styles.page} aria-labelledby="bag-title">
      {lines.length > 0 ? (
        <Bag lines={lines} groups={groups} note={note} setNote={setNote} onRequest={request} />
      ) : justSent ? (
        <Confirmation request={justSent} />
      ) : (
        <Empty />
      )}

      {earlier.length > 0 && (
        <section className={styles.requested} aria-labelledby="requested-title">
          <h2 id="requested-title" className={styles.sectionTitle}>
            Requested
          </h2>
          <ul className={styles.requestList}>
            {earlier.map((r) => (
              <li key={r.id} className={styles.requestCard}>
                <RequestSummary request={r} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  )
}

/* ─────────────────────────── the bag ─────────────────────────── */

type BagProps = {
  lines: Line[]
  groups: Group[]
  note: string
  setNote: (v: string) => void
  onRequest: () => void
}

function Bag({ lines, groups, note, setNote, onRequest }: BagProps) {
  const { removeFromBag, restoreToBag, addWish } = useSaved()
  const { toast } = useProjects()
  const navigate = useNavigate()
  const [announce, setAnnounce] = useState('')

  const known = lines.filter((l) => l.price != null)
  const total = known.reduce((sum, l) => sum + l.price!, 0)
  const unknown = lines.length - known.length

  const remove = (l: Line) => {
    const gone = removeFromBag(l.item.materialId, l.item.seller, l.item.product)
    if (!gone) return
    setAnnounce(`${l.name} removed from your sample bag.`)
    toast({
      text: `${l.name} removed ·`,
      ms: UNDO_MS,
      action: { label: 'Undo', onClick: () => restoreToBag(gone.item, gone.at) },
    })
  }
  const toWishlist = (l: Line) => {
    // addWish never adds the same material twice
    addWish(l.item.materialId)
    removeFromBag(l.item.materialId, l.item.seller, l.item.product)
    setAnnounce(`${l.name} moved to your wishlist.`)
    toast({ text: `${l.name} moved to wishlist ·`, ms: 4200, action: { label: 'View', onClick: () => navigate('/wishlist') } })
  }

  return (
    <>
      <header className={styles.head}>
        <h1 id="bag-title" className={styles.title}>
          Your sample bag
        </h1>
        <p className={styles.sub}>{countLine(lines.length, groups.length)}</p>
      </header>

      <div className={styles.layout}>
        <div className={styles.groups}>
          {groups.map((g) => (
            <section key={g.seller} className={styles.group} aria-label={`Samples from ${g.name}`}>
              <header className={styles.groupHead}>
                <h2 className={styles.seller}>{g.name}</h2>
                <p className={styles.meta}>
                  {g.city ?? <>City: {CONFIRM.toLowerCase()}</>}
                  <span aria-hidden="true"> · </span>
                  Delivery time: {CONFIRM.toLowerCase()}
                </p>
              </header>
              <ul className={styles.samples}>
                {g.lines.map((l) => (
                  <li key={l.key} className={styles.sample}>
                    <Link to={`/material/${l.item.materialId}`} className={styles.swatchLink} tabIndex={-1} aria-hidden="true">
                      <FabricSwatch id={l.item.materialId} className={styles.swatch} />
                    </Link>
                    <h3 className={styles.name}>
                      <Link to={`/material/${l.item.materialId}`}>{l.name}</Link>
                    </h3>
                    {l.product && <p className={styles.meta}>{l.product}</p>}
                    <p className={styles.facts}>
                      <span>{l.size ?? <>Size: {CONFIRM.toLowerCase()}</>}</span>
                      <span className={l.price != null ? styles.price : undefined}>
                        {l.price != null ? (
                          inrText(l.price)
                        ) : l.perMetre != null ? (
                          `${inrText(l.perMetre)} / m`
                        ) : (
                          <>Price: {CONFIRM.toLowerCase()}</>
                        )}
                      </span>
                    </p>
                    <div className={styles.actions}>
                      <button
                        type="button"
                        className={styles.textBtn}
                        onClick={() => toWishlist(l)}
                        aria-label={`Move ${l.name} from ${g.name} to wishlist`}
                      >
                        Move to wishlist
                      </button>
                      <button
                        type="button"
                        className={styles.textBtn}
                        onClick={() => remove(l)}
                        aria-label={`Remove ${l.name} from ${g.name}`}
                      >
                        Remove
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <aside className={styles.summary} aria-labelledby="summary-title">
          <h2 id="summary-title" className={styles.summaryTitle}>
            Summary
          </h2>
          <dl className={styles.rows}>
            <div>
              <dt>Samples</dt>
              <dd>{lines.length}</dd>
            </div>
            <div>
              <dt>Sellers</dt>
              <dd>{groups.length}</dd>
            </div>
            {known.length > 0 && (
              <div className={styles.totalRow}>
                <dt>Total</dt>
                <dd>{inrText(total)}</dd>
              </div>
            )}
          </dl>
          {unknown > 0 && (
            <p className={styles.small}>
              {known.length > 0
                ? `Plus ${plural(unknown, 'sample')} without a listed sample price: ${CONFIRM.toLowerCase()}.`
                : `Sample prices: ${CONFIRM.toLowerCase()}.`}
            </p>
          )}
          <label className={styles.field}>
            <span>
              What are you making? <span className={styles.optional}>(optional)</span>
            </span>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              placeholder="e.g. a summer shirt for my final collection"
            />
          </label>
          <button type="button" className={styles.primary} onClick={onRequest}>
            Request samples
          </button>
          <p className={styles.small}>Prototype: nothing is paid and no request leaves this browser.</p>
        </aside>
      </div>

      <p className="visually-hidden" aria-live="polite">
        {announce}
      </p>
    </>
  )
}

/* ─────────────────────────── empty ─────────────────────────── */

function Empty() {
  const { wishes } = useSaved()
  // the latest saves first
  const picks = [...wishes]
    .reverse()
    .map((e) => byId(e.materialId))
    .filter((m): m is NonNullable<typeof m> => !!m)
    .slice(0, FROM_WISHLIST)

  return (
    <>
      <header className={`${styles.head} ${styles.emptyHead}`}>
        <h1 id="bag-title" className={styles.title}>
          Feel it before you buy it.
        </h1>
        <p className={styles.lede}>Add small samples of fabrics you like and request them from sellers.</p>
        {!picks.length && (
          <Link to="/library" className={styles.primary}>
            Browse the library
          </Link>
        )}
      </header>

      {picks.length > 0 && (
        <section className={styles.fromWish} aria-labelledby="from-wish-title">
          <h2 id="from-wish-title" className={styles.sectionTitle}>
            From your wishlist
          </h2>
          <ul className={styles.wishGrid}>
            {picks.map((m) => (
              <li key={m.id} className={styles.wishCard}>
                <Link to={`/material/${m.id}`} className={styles.swatchLink} tabIndex={-1} aria-hidden="true">
                  <FabricSwatch id={m.id} className={styles.swatch} />
                </Link>
                <h3 className={styles.name}>
                  <Link to={`/material/${m.id}`}>{m.name}</Link>
                </h3>
                <p className={styles.meta}>{m.family}</p>
                <AddSample material={m} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}

/* ─────────────────────────── after requesting ─────────────────────────── */

function Confirmation({ request }: { request: SentRequest }) {
  const groups = toGroups(toLines(request.items))
  const heading = useRef<HTMLHeadingElement>(null)
  // the button that was pressed is gone: keyboard and screen reader users land on the heading
  useEffect(() => heading.current?.focus({ preventScroll: true }), [])
  return (
    <>
      <header className={styles.head}>
        <p className={styles.kicker} aria-hidden="true">
          ✓
        </p>
        <h1 id="bag-title" className={styles.title} ref={heading} tabIndex={-1}>
          Samples requested
        </h1>
        <p className={styles.sub}>
          {countLine(request.items.length, groups.length)}. Each seller will reply in Messages to confirm size, price and
          delivery.
        </p>
      </header>
      <div className={styles.confirm}>
        <RequestGroups groups={groups} large />
        {request.note && <p className={styles.noteLine}>Your note: “{request.note}”</p>}
        <p className={styles.small}>Prototype: nothing was paid and no request left this browser.</p>
        <Link to="/library" className={styles.textLink}>
          Keep browsing the library <span aria-hidden="true">→</span>
        </Link>
      </div>
    </>
  )
}

function RequestSummary({ request }: { request: SentRequest }) {
  const groups = toGroups(toLines(request.items))
  return (
    <>
      <p className={styles.requestHead}>
        <span className={styles.status}>{STATUS[request.status] ?? 'Requested'}</span> Requested {dayText(request.sentAt)}
        <span aria-hidden="true"> · </span>
        {countLine(request.items.length, groups.length)}
      </p>
      <RequestGroups groups={groups} />
    </>
  )
}

/** The requested swatches by seller, each with "Message seller". */
function RequestGroups({ groups, large = false }: { groups: Group[]; large?: boolean }) {
  return (
    <ul className={`${styles.reqGroups} ${large ? styles.reqLarge : ''}`}>
      {groups.map((g) => (
        <li key={g.seller} className={styles.reqGroup}>
          <div className={styles.reqTop}>
            <div>
              <h3 className={styles.reqSeller}>{g.name}</h3>
              <p className={styles.meta}>{g.city ?? <>City: {CONFIRM.toLowerCase()}</>}</p>
            </div>
            <Link to={`/chat?seller=${encodeURIComponent(g.seller)}`} className={styles.textLink}>
              Message seller <span aria-hidden="true">→</span>
            </Link>
          </div>
          <ul className={styles.reqSwatches}>
            {g.lines.map((l) => (
              <li key={l.key} className={styles.reqSwatch}>
                <FabricSwatch id={l.item.materialId} className={styles.reqImg} />
                <span className={styles.reqName}>{l.name}</span>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  )
}
