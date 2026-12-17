import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { byId, materials, type Material, type Seller } from '../data/materials'
import { sellerOf, useSaved, type BagItem, type SentRequest, type Tracked } from '../saved/SavedContext'
import { trackAt, useNow } from '../saved/tracking'
import { AfterDelivery, DemoNext, PrototypeNote, StepLine, StepText, Timeline } from '../saved/TrackingCard'
import { samplePrice, sampleSize, sellerCity } from '../saved/sample'
import { useProjects } from '../projects/ProjectsContext'
import { FabricSwatch } from '../components/FabricSwatch/FabricSwatch'
import { zigzag } from '../components/FabricSwatch/zigzag'
import { AddSample, sampleListings } from '../components/AddSample/AddSample'
import { inrText, sellerName } from '../material/profile'
import styles from './SampleBag.module.css'

const UNDO_MS = 6000
/** fabrics suggested in an empty bag */
const SUGGESTED = 3
/** requested cards shown before "Show all" */
const REQUESTED_SHOWN = 6
/** a fine pinked edge: teeth per side and their depth (% of the side) */
const EDGE = { slot: zigzag(30, 1.6), card: zigzag(16, 2.8) }

const plural = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`
const countLine = (samples: number, sellers: number) => `${plural(samples, 'sample')} from ${plural(sellers, 'seller')}`
function dayText(iso: string) {
  const d = new Date(iso)
  const thisYear = d.getFullYear() === new Date().getFullYear()
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(thisYear ? {} : { year: 'numeric' }) })
}

/** One sample, with only what the listing data says. */
type Line = {
  key: string
  item: BagItem
  name: string
  seller: string
  city: string | null
  size: string | null
  price: number | null
  /** the listing's ₹ / m, shown when the sample price can't be worked out */
  perMetre: number | null
}
type Group = { seller: string; name: string; city: string | null; lines: Line[] }

function toLines(items: BagItem[]): Line[] {
  return items.map((item) => {
    const s: Seller | undefined = sellerOf(item)
    return {
      key: `${item.materialId}|${item.seller}|${item.product}`,
      item,
      name: byId(item.materialId)?.name ?? item.materialId,
      seller: sellerName(item.seller),
      city: sellerCity(s),
      size: sampleSize(s),
      price: samplePrice(s),
      perMetre: s?.priceINRPerMetre ?? null,
    }
  })
}

function toGroups(lines: Line[]): Group[] {
  const map = new Map<string, Line[]>()
  for (const l of lines) map.set(l.item.seller, [...(map.get(l.item.seller) ?? []), l])
  return [...map].map(([seller, ls]) => ({ seller, name: ls[0].seller, city: ls[0].city, lines: ls }))
}

const sellerCityText = (name: string, city: string | null) => (city ? `${name}, ${city}` : name)

/** Two slots per row on phones, four elsewhere. */
function useColumns() {
  const query = '(max-width: 640px)'
  const [narrow, setNarrow] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const mq = window.matchMedia(query)
    const on = () => setNarrow(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return narrow ? 2 : 4
}

/** A square swatch cut with a fine pinked edge. */
function Cut({ id, edge, className = '' }: { id: string; edge: string; className?: string }) {
  return (
    <div className={`${styles.cut} ${className}`} style={{ clipPath: edge }}>
      <FabricSwatch id={id} pinked={false} className={styles.cutImg} />
    </div>
  )
}

/* ─────────────────────────── page ─────────────────────────── */

/** /sample-bag: samples to touch before buying, in one swatch card, then requested in one go (prototype: no payment). */
export function SampleBagPage() {
  const { bag, sent, sendBag } = useSaved()
  /** the request just made on this visit: a short confirmation above the card */
  const [justSent, setJustSent] = useState<SentRequest | null>(null)

  // always open at the top of the page, a reload included (the browser would otherwise put
  // back the old scroll position after the page loads)
  useLayoutEffect(() => {
    const prev = window.history.scrollRestoration
    window.history.scrollRestoration = 'manual'
    window.scrollTo(0, 0)
    return () => {
      window.history.scrollRestoration = prev
    }
  }, [])

  const lines = useMemo(() => toLines(bag), [bag])
  const requests = useMemo(() => [...sent].sort((a, b) => b.sentAt.localeCompare(a.sentAt)), [sent])

  // both counts are individual samples, from the same data as the cards
  const requestedCount = useMemo(() => sent.reduce((n, r) => n + r.items.length, 0), [sent])

  const request = () => {
    const req = sendBag({ deliverTo: '', note: '' })
    if (!req) return
    setJustSent(req)
    window.scrollTo(0, 0)
  }

  return (
    <article className={styles.page} aria-labelledby="bag-title">
      <header className={styles.head}>
        <h1 id="bag-title" className={styles.title}>
          Your sample bag
        </h1>
        <p className={styles.sub}>
          {lines.length} in your bag
          {requestedCount > 0 && (
            <>
              <span aria-hidden="true"> · </span>
              {requestedCount} requested
            </>
          )}
        </p>
        {!lines.length && <p className={styles.sub}>Feel it before you buy it. Add fabrics and request small samples.</p>}
      </header>

      {justSent && !lines.length && <Confirmation request={justSent} />}

      <SwatchCard lines={lines} requestedCount={requestedCount} onRequest={request} />

      {requests.length > 0 && <Requested requests={requests} count={requestedCount} />}
    </article>
  )
}

/* ─────────────────────────── the swatch card ─────────────────────────── */

type CardProps = { lines: Line[]; requestedCount: number; onRequest: () => void }

function SwatchCard({ lines, requestedCount, onRequest }: CardProps) {
  const { removeFromBag, restoreToBag, addWish, wishes } = useSaved()
  const { toast } = useProjects()
  const navigate = useNavigate()
  const cols = useColumns()
  const [announce, setAnnounce] = useState('')

  // an empty bag still shows the card: a few fabrics to start from
  const suggestions = useMemo<{ label: string; list: Material[] }>(() => {
    if (lines.length) return { label: '', list: [] }
    const fromWish = [...wishes]
      .reverse()
      .map((e) => byId(e.materialId))
      // only fabrics a sample can be asked for
      .filter((m): m is Material => !!m && sampleListings(m).length > 0)
      .slice(0, SUGGESTED)
    if (fromWish.length) return { label: 'From your wishlist', list: fromWish }
    // no popularity data exists: the library's first fabrics that offer samples
    return { label: 'Popular', list: materials.filter((m) => sampleListings(m).length).slice(0, SUGGESTED) }
  }, [lines.length, wishes])

  // one "Add a fabric" box after the last swatch: it fills what's left of that row,
  // or, when the row is full, sits under it as a slim full-width bar
  const used = lines.length + suggestions.list.length
  const left = (cols - (used % cols)) % cols
  const bar = left === 0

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
    <div className={styles.layout}>
      <section className={styles.panel} aria-label="Samples in your bag">
        <ul className={styles.slots}>
          {lines.map((l) => {
            const price =
              l.price != null ? inrText(l.price) : l.perMetre != null ? `Fabric price ${inrText(l.perMetre)} / m` : null
            return (
              <li key={l.key} className={styles.slot}>
                <div className={styles.swatchBox}>
                  <Link to={`/material/${l.item.materialId}`} tabIndex={-1} aria-hidden="true" className={styles.swatchLink}>
                    <Cut id={l.item.materialId} edge={EDGE.slot} />
                  </Link>
                  <div className={styles.hoverActions}>
                    <button
                      type="button"
                      className={styles.chipBtn}
                      onClick={() => toWishlist(l)}
                      aria-label={`Move ${l.name} from ${l.seller} to wishlist`}
                    >
                      Move to wishlist
                    </button>
                    <button
                      type="button"
                      className={styles.chipBtn}
                      onClick={() => remove(l)}
                      aria-label={`Remove ${l.name} from ${l.seller}`}
                    >
                      Remove
                    </button>
                  </div>
                </div>
                <h2 className={styles.name}>
                  <Link to={`/material/${l.item.materialId}`}>{l.name}</Link>
                </h2>
                <p className={styles.muted}>{sellerCityText(l.seller, l.city)}</p>
                {(l.size || price) && (
                  <p className={styles.facts}>
                    {l.size && <span>{l.size}</span>}
                    {price && <span className={styles.price}>{price}</span>}
                  </p>
                )}
              </li>
            )
          })}

          {suggestions.list.map((m) => (
            <li key={m.id} className={`${styles.slot} ${styles.suggested}`}>
              <div className={styles.swatchBox}>
                <Link to={`/material/${m.id}`} tabIndex={-1} aria-hidden="true" className={styles.swatchLink}>
                  <Cut id={m.id} edge={EDGE.slot} className={styles.faded} />
                </Link>
                <span className={styles.tag}>{suggestions.label}</span>
              </div>
              <h2 className={styles.name}>
                <Link to={`/material/${m.id}`}>{m.name}</Link>
              </h2>
              <p className={styles.muted}>{m.family}</p>
              <div className={styles.suggestAction}>
                <AddSample material={m} />
              </div>
            </li>
          ))}

          <motion.li
            key="add"
            layout
            transition={{ layout: { duration: 0.25, ease: [0.4, 0, 0.2, 1] } }}
            className={`${styles.addItem} ${bar ? styles.addBar : ''}`}
            // the radius is set here so the resize animation keeps the corners round
            style={{ gridColumn: bar ? '1 / -1' : `span ${left}`, borderRadius: 14 }}
          >
            <Link to="/library" className={styles.addSlot}>
              <motion.span layout="position" className={styles.addInner}>
                <span className={styles.plus} aria-hidden="true">
                  +
                </span>
                <span className={styles.addText}>
                  <span className={styles.addTitle}>Add a fabric</span>
                  <span className={styles.addHint}>From the library or your wishlist</span>
                </span>
              </motion.span>
            </Link>
          </motion.li>
        </ul>
      </section>

      <aside className={styles.summary} aria-labelledby="summary-title">
        <h2 id="summary-title" className="visually-hidden">
          Summary
        </h2>
        <dl className={styles.rows}>
          <div>
            <dt>In your bag</dt>
            <dd>{lines.length}</dd>
          </div>
          <div>
            <dt>
              {requestedCount > 0 ? (
                <a href="#requested" className={styles.rowLink}>
                  Requested
                </a>
              ) : (
                'Requested'
              )}
            </dt>
            <dd>{requestedCount}</dd>
          </div>
        </dl>
        <p className={styles.small}>Sellers confirm price and delivery.</p>
        {lines.length ? (
          <button type="button" className={styles.primary} onClick={onRequest}>
            Request samples
          </button>
        ) : (
          <Link to="/library" className={styles.primary}>
            Browse the library
          </Link>
        )}
        <p className={styles.small}>No payment needed now.</p>
      </aside>

      <p className="visually-hidden" aria-live="polite">
        {announce}
      </p>
    </div>
  )
}

/* ─────────────────────────── after requesting ─────────────────────────── */

function Confirmation({ request }: { request: SentRequest }) {
  const heading = useRef<HTMLHeadingElement>(null)
  const sellers = new Set(request.items.map((x) => x.seller)).size
  // the button that was pressed is gone: keyboard and screen reader users land here
  useEffect(() => heading.current?.focus({ preventScroll: true }), [])
  return (
    <div className={styles.confirm} role="status">
      <span className={styles.tick} aria-hidden="true">
        ✓
      </span>
      <div>
        <h2 className={styles.confirmTitle} ref={heading} tabIndex={-1}>
          Samples requested
        </h2>
        <p className={styles.muted}>
          {countLine(request.items.length, sellers)}. You can track each one below.{' '}
          <a href="#requested" className={styles.textLink}>
            Track samples
          </a>
        </p>
      </div>
    </div>
  )
}

/* ─────────────────────────── requested ─────────────────────────── */

type ReqCard = { key: string; day: string; req: Tracked; group: Group }

function Requested({ requests, count }: { requests: Tracked[]; count: number }) {
  const [all, setAll] = useState(false)
  const now = useNow(1000)
  // one card per seller in each request, newest first, all in one grid
  const cards: ReqCard[] = requests.flatMap((r) =>
    toGroups(toLines(r.items)).map((g) => ({ key: `${r.id}|${g.seller}`, day: dayText(r.sentAt), req: r, group: g })),
  )
  const shown = all ? cards : cards.slice(0, REQUESTED_SHOWN)

  return (
    <section id="requested" className={styles.requested} aria-labelledby="requested-title">
      <h2 id="requested-title" className={styles.sectionTitle}>
        Requested ({count})
      </h2>
      <ul className={styles.reqGrid}>
        {shown.map((c) => (
          <ReqCardItem key={c.key} c={c} now={now} />
        ))}
      </ul>
      {cards.length > REQUESTED_SHOWN && (
        <button type="button" className={styles.showAll} onClick={() => setAll((v) => !v)} aria-expanded={all}>
          {all ? 'Show fewer' : `Show all (${cards.length})`}
        </button>
      )}
    </section>
  )
}

/** One requested card: where the sample is, with its full timeline a click away. */
function ReqCardItem({ c, now }: { c: ReqCard; now: number }) {
  const [open, setOpen] = useState(false)
  const t = trackAt(c.req.track, now)
  const id = `track-${c.key.replace(/[^a-z0-9]/gi, '')}`
  return (
    <li className={`${styles.reqCard} ${open ? styles.reqOpen : ''}`}>
      <SwatchStack lines={c.group.lines} />
      <div className={styles.reqText}>
        <p className={styles.reqName}>{c.group.lines.map((l) => l.name).join(', ')}</p>
        <p className={styles.muted}>
          {sellerCityText(c.group.name, c.group.city)} · requested {c.day}
        </p>
        <StepText t={t} now={now} />
        <StepLine t={t} />
        <p className={styles.reqLinks}>
          <button type="button" className={styles.textLink} aria-expanded={open} aria-controls={id} onClick={() => setOpen((v) => !v)}>
            {open ? 'Hide tracking' : 'Track sample'}
          </button>
          <Link to={`/chat?seller=${encodeURIComponent(c.group.seller)}`} className={styles.textLink}>
            Message seller <span aria-hidden="true">→</span>
          </Link>
          <DemoNext reqId={c.req.id} t={t} />
        </p>
      </div>
      {open && (
        <div id={id} className={styles.reqTrack}>
          <Timeline times={c.req.track} t={t} />
          {t.delivered && <AfterDelivery materialId={c.group.lines[0].item.materialId} seller={c.group.seller} />}
          <PrototypeNote />
        </div>
      )}
    </li>
  )
}

/** One swatch, or several overlapping slightly when one request had more fabrics from that seller. */
function SwatchStack({ lines }: { lines: Line[] }) {
  const shown = lines.slice(0, 3)
  const n = shown.length
  // each one sits a little right of and below the one before; the first is on top
  const step = 20
  const size = 110 - step * (n - 1)
  return (
    <div className={styles.stack} aria-hidden="true">
      {shown.map((l, i) => (
        <div
          key={l.key}
          className={styles.stackItem}
          style={{ width: size, height: size, left: i * step, top: i * step * 0.6, zIndex: n - i }}
        >
          <Cut id={l.item.materialId} edge={EDGE.card} />
        </div>
      ))}
    </div>
  )
}
