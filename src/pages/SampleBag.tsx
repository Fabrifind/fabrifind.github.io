import { useId, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { byId } from '../data/materials'
import { useMode } from '../mode/ModeContext'
import { sellerOf, useSaved, type BagItem } from '../saved/SavedContext'
import { FabricSwatch } from '../components/FabricSwatch/FabricSwatch'
import { inrText, packMetres, sellerName } from '../material/profile'
import styles from './SampleBag.module.css'

/* ─────────────────────────── tuning ─────────────────────────── */

const STEP = 0.5
const MIN_QTY = 0.5
const MAX_QTY = { student: 5, brand: 50 } as const
/** seconds: cards slide in, then the flap folds, then the seal presses; envelopes follow each other */
const T = { slide: 0.8, flap: 0.7, seal: 0.45, stagger: 0.25 }

const NOTE = {
  student: 'Student sample request. Please confirm the composition, GSM and width.',
  brand: 'Sampling ahead of a bulk order. Please confirm the composition, GSM, width and lead time.',
}

const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten']
const countText = (n: number) => WORDS[n] ?? String(n)
const metres = (q: number) => `${Number.isInteger(q) ? q : q.toFixed(1)} m`

type Line = { item: BagItem; qty: number; name: string; seller: string; price: number | null; pack: number | null }
type Group = { seller: string; lines: Line[] }

/* ─────────────────────────── page ─────────────────────────── */

/** /sample-bag: burgundy envelopes (one per seller) and the request slip. */
export function SampleBagPage() {
  const { mode } = useMode()
  const { bag, qtyOf, updateQty, removeFromBag, sendBag } = useSaved()
  const reduced = useReducedMotion() ?? false

  const [deliverTo, setDeliverTo] = useState('')
  const [note, setNote] = useState(NOTE[mode])
  const [qtyLater, setQtyLater] = useState('')
  const [targetPrice, setTargetPrice] = useState('')
  // after sending, the bag is empty: the page keeps what was sent to show it sealed
  const [sentLines, setSentLines] = useState<Line[] | null>(null)
  const [announce, setAnnounce] = useState('')

  const liveLines = useMemo<Line[]>(
    () =>
      bag.map((item) => {
        const s = sellerOf(item)
        return {
          item,
          qty: qtyOf(item),
          name: byId(item.materialId)?.name ?? item.materialId,
          seller: sellerName(item.seller),
          price: s?.priceINRPerMetre ?? null,
          pack: s ? packMetres(s) : null,
        }
      }),
    [bag, qtyOf],
  )
  const sent = sentLines !== null
  const lines = sentLines ?? liveLines
  const groups = useMemo(() => groupBySeller(lines), [lines])

  const known = lines.filter((l) => l.price != null)
  const total = known.reduce((sum, l) => sum + l.price! * l.qty, 0)
  const onRequest = lines.length - known.length
  const max = MAX_QTY[mode]

  const setQty = (l: Line, q: number) => {
    const next = Math.min(max, Math.max(MIN_QTY, Math.round(q / STEP) * STEP))
    updateQty(l.item.materialId, l.item.seller, next, l.item.product)
  }
  const remove = (l: Line) => {
    removeFromBag(l.item.materialId, l.item.seller, l.item.product)
    const left = bag.length - 1
    setAnnounce(`${l.name} from ${l.seller} removed. ${left ? `${left} left in your bag.` : 'Your bag is empty.'}`)
  }

  const send = () => {
    if (!liveLines.length) return
    const num = (v: string) => (v.trim() && Number.isFinite(+v) ? +v : null)
    setSentLines(liveLines)
    sendBag({
      deliverTo: deliverTo.trim(),
      note: note.trim(),
      ...(mode === 'brand' ? { bulk: { qtyLater: num(qtyLater), targetPrice: num(targetPrice) } } : {}),
    })
    const wait = reduced ? 0 : (T.slide + T.flap + T.seal + T.stagger * (groups.length - 1)) * 1000
    window.setTimeout(() => setAnnounce('Sealed and on its way. Track it in My Projects.'), wait)
  }

  const n = lines.length
  const plural = groups.length > 1 ? 'requests' : 'request'

  return (
    <article className={styles.page} aria-labelledby="bag-title">
      <header className={styles.head}>
        <h1 id="bag-title" className={styles.title}>
          Your sample bag
        </h1>
        <p className={styles.sub}>
          {sent
            ? `${countText(n)} ${n === 1 ? 'sample' : 'samples'} sealed & posted.`
            : n
              ? `${countText(n)} ${n === 1 ? 'sample' : 'samples'} waiting to be posted.`
              : 'Nothing waiting to be posted.'}
        </p>
      </header>

      {n === 0 ? (
        <div className={styles.empty}>
          <Envelope lines={[]} sealed={false} index={0} reduced={reduced} />
          <p className={styles.script}>your bag is empty</p>
          <Link to="/library" className={styles.link}>
            add samples from any material’s sellers <span aria-hidden="true">→</span>
          </Link>
        </div>
      ) : (
        <div className={styles.layout}>
          <div className={`${styles.stage} ${groups.length > 1 ? styles.many : ''}`}>
            {groups.map((g, i) => (
              <Envelope key={g.seller} lines={g.lines} sealed={sent} index={i} reduced={reduced} />
            ))}
          </div>

          <div className={styles.slipShadow}>
            <section className={styles.slip} aria-labelledby="slip-title">
              <h2 id="slip-title" className={styles.slipTitle}>
                Request slip
              </h2>

              <ul className={styles.lines}>
                {lines.map((l) => (
                  <li key={`${l.item.materialId}|${l.item.seller}|${l.item.product}`} className={styles.line}>
                    <div className={styles.lineTop}>
                      <span>
                        {l.name} · {metres(l.qty)} · {l.seller}
                      </span>
                      <span className={styles.linePrice}>
                        {l.price != null ? inrText(l.price * l.qty) : 'price on request'}
                      </span>
                    </div>
                    {!sent && (
                      <div className={styles.lineControls}>
                        {l.pack ? (
                          <span className={styles.pack}>sold as a {metres(l.pack)} pack</span>
                        ) : (
                          <span className={styles.stepper} role="group" aria-label={`${l.name} from ${l.seller}, metres`}>
                            <button
                              type="button"
                              onClick={() => setQty(l, l.qty - STEP)}
                              disabled={l.qty <= MIN_QTY}
                              aria-label={`Less ${l.name} from ${l.seller}`}
                            >
                              −
                            </button>
                            <span aria-live="polite">{metres(l.qty)}</span>
                            <button
                              type="button"
                              onClick={() => setQty(l, l.qty + STEP)}
                              disabled={l.qty >= max}
                              aria-label={`More ${l.name} from ${l.seller}`}
                            >
                              +
                            </button>
                          </span>
                        )}
                        <button
                          type="button"
                          className={styles.remove}
                          onClick={() => remove(l)}
                          aria-label={`Remove ${l.name} from ${l.seller}`}
                        >
                          remove
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>

              <div className={styles.total}>
                <span>Approx. total</span>
                <span className={styles.totalNum}>
                  {known.length ? inrText(total) : '—'}
                  {onRequest > 0 && known.length > 0 && <small> + {onRequest} on request</small>}
                  {onRequest > 0 && !known.length && <small> price on request</small>}
                </span>
              </div>
              <p className={styles.small}>Prices from public listings; sellers confirm the final price and postage.</p>

              <label className={styles.field}>
                <span>Deliver to</span>
                <input
                  value={deliverTo}
                  onChange={(e) => setDeliverTo(e.target.value)}
                  placeholder="name · city"
                  disabled={sent}
                  autoComplete="off"
                />
              </label>
              <label className={styles.field}>
                <span>Note to sellers</span>
                <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} disabled={sent} />
              </label>
              {mode === 'brand' && (
                <div className={styles.pair}>
                  <label className={styles.field}>
                    <span>Quantity needed later (m)</span>
                    <input
                      inputMode="decimal"
                      value={qtyLater}
                      onChange={(e) => setQtyLater(e.target.value.replace(/[^\d.]/g, ''))}
                      placeholder="e.g. 300"
                      disabled={sent}
                    />
                  </label>
                  <label className={styles.field}>
                    <span>Target price / m</span>
                    <input
                      inputMode="decimal"
                      value={targetPrice}
                      onChange={(e) => setTargetPrice(e.target.value.replace(/[^\d.]/g, ''))}
                      placeholder="₹"
                      disabled={sent}
                    />
                  </label>
                </div>
              )}

              <button type="button" className={`${styles.send} ${sent ? styles.sent : ''}`} onClick={send} disabled={sent}>
                {sent ? 'sealed & sent ✓ · track it in My Projects' : `seal & send ${plural}`}
              </button>
              {sent && (
                <Link to="/projects" className={styles.track}>
                  open My Projects <span aria-hidden="true">→</span>
                </Link>
              )}
              <p className={styles.demo}>Demo: no request is really sent.</p>
            </section>
          </div>
        </div>
      )}

      <p className="visually-hidden" aria-live="polite">
        {announce}
      </p>
    </article>
  )
}

function groupBySeller(lines: Line[]): Group[] {
  const map = new Map<string, Line[]>()
  for (const l of lines) map.set(l.item.seller, [...(map.get(l.item.seller) ?? []), l])
  return [...map].map(([, ls]) => ({ seller: ls[0].seller, lines: ls }))
}

/* ─────────────────────────── the envelope ─────────────────────────── */

type EnvelopeProps = { lines: Line[]; sealed: boolean; index: number; reduced: boolean }

/**
 * A burgundy envelope. Layers, back to front: back panel · open flap · sample cards ·
 * side and bottom pockets · closed flap · wax seal. The flap swaps from behind the cards
 * to in front of the pockets halfway through its fold (when it's edge-on).
 */
function Envelope({ lines, sealed, index, reduced }: EnvelopeProps) {
  const start = reduced ? 0 : index * T.stagger
  const d = (s: number) => (reduced ? 0 : s)
  const flapAt = start + d(T.slide)
  const sealAt = flapAt + d(T.flap)
  const uid = useId().replace(/:/g, '')
  const g = (n: string) => `env-${n}-${uid}`
  const label = lines.length
    ? `Envelope to ${lines[0].seller}: ${lines.map((l) => `${l.name}, ${metres(l.qty)}`).join('; ')}${sealed ? ', sealed' : ''}`
    : 'An empty envelope'

  return (
    <figure className={styles.envWrap} aria-label={label} role="img">
      <div className={styles.envSpace} />
      <div className={styles.env}>
        <div className={styles.back} />

        <motion.div
          className={styles.flap}
          initial={false}
          animate={{ rotateX: sealed ? 0 : 180, zIndex: sealed ? 4 : 1 }}
          transition={{
            rotateX: { delay: flapAt, duration: d(T.flap), ease: [0.65, 0, 0.35, 1] },
            zIndex: { delay: flapAt + d(T.flap) / 2, duration: 0 },
          }}
          style={{ transformPerspective: 900 }}
        >
          <svg viewBox="0 0 400 165" preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <linearGradient id={g('flap')} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="var(--envelope-flap-top)" />
                <stop offset="1" stopColor="var(--envelope-flap-bottom)" />
              </linearGradient>
            </defs>
            <path d="M0 0 H400 L216 152 Q200 166 184 152 Z" fill={`url(#${g('flap')})`} />
            <path d="M0 0 L184 152 Q200 166 216 152 L400 0" className={styles.fold} />
            <path d="M1 1.5 L184.5 153.5 Q200 167 215.5 153.5 L399 1.5" className={styles.foldLight} />
          </svg>
        </motion.div>

        {lines.map((l, i) => {
          const tilt = (i - (lines.length - 1) / 2) * 4
          return (
            <motion.div
              key={`${l.item.materialId}|${l.item.product}`}
              className={styles.card}
              initial={false}
              animate={{ top: sealed ? '7%' : '-44%' }}
              transition={{ delay: start + i * 0.06, duration: d(T.slide), ease: [0.45, 0, 0.2, 1] }}
              style={{ rotate: tilt, x: `${(i - (lines.length - 1) / 2) * 6}%`, zIndex: 2 }}
            >
              <FabricSwatch id={l.item.materialId} pinked={false} className={styles.cardPhoto} />
              <p className={styles.cardName}>{l.name}</p>
              <p className={styles.cardLine}>
                {metres(l.qty)} sample · from {l.seller}
              </p>
            </motion.div>
          )
        })}

        <svg className={styles.pockets} viewBox="0 0 400 270" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id={g('left')} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="var(--envelope-left)" />
              <stop offset="1" stopColor="var(--wine)" />
            </linearGradient>
            <linearGradient id={g('right')} x1="1" y1="0" x2="0" y2="0">
              <stop offset="0" stopColor="var(--envelope-right)" />
              <stop offset="1" stopColor="var(--envelope-right-edge)" />
            </linearGradient>
            <linearGradient id={g('bottom')} x1="0" y1="1" x2="0" y2="0">
              <stop offset="0" stopColor="var(--envelope-bottom)" />
              <stop offset="1" stopColor="var(--envelope-bottom-edge)" />
            </linearGradient>
          </defs>
          <path d="M0 0 L186 138 Q196 147 186 156 L0 270 Z" fill={`url(#${g('left')})`} />
          <path d="M400 0 L214 138 Q204 147 214 156 L400 270 Z" fill={`url(#${g('right')})`} />
          <path d="M0 0 L186 138 Q196 147 186 156 L0 270" className={styles.fold} />
          <path d="M400 0 L214 138 Q204 147 214 156 L400 270" className={styles.fold} />
          <path d="M0 270 L184 152 Q200 141 216 152 L400 270 Z" fill={`url(#${g('bottom')})`} />
          <path d="M0 270 L184 152 Q200 141 216 152 L400 270" className={styles.fold} />
          <path d="M1 269 L184.5 153.5 Q200 142.5 215.5 153.5 L399 269" className={styles.foldLight} />
        </svg>

        {sealed && (
          <motion.div
            className={styles.seal}
            initial={reduced ? false : { scale: 1.7, opacity: 0, x: '-50%', y: '-50%' }}
            animate={{ scale: 1, opacity: 1, x: '-50%', y: '-50%' }}
            transition={
              reduced
                ? { duration: 0 }
                : { delay: sealAt, scale: { delay: sealAt, type: 'spring', stiffness: 320, damping: 14 }, opacity: { delay: sealAt, duration: 0.15 } }
            }
          >
            <WaxSeal />
          </motion.div>
        )}
      </div>

      {sealed && (
        <motion.figcaption
          className={styles.caption}
          aria-hidden="true"
          initial={reduced ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: reduced ? 0 : sealAt + d(T.seal), duration: d(0.5) }}
        >
          sealed &amp; on its way
        </motion.figcaption>
      )}
    </figure>
  )
}

/** A deep rose wax seal with an embossed rose. */
function WaxSeal() {
  const gid = `wax-${useId().replace(/:/g, '')}`
  const rose = (
    <>
      {/* bloom */}
      <path d="M24.5 24 C24 17.5 28.5 14 32 14 C36 14 40 17.5 39.5 23.5 C39 29 35.5 32 32 32 C28.5 32 25 29 24.5 24 Z" />
      <path d="M31.5 18.5 C35 18 36.5 21.5 34.5 24 C32.5 26.5 28.8 25 29.5 22" />
      <path d="M27 21 C26.5 26.5 31 29.5 36 27" />
      <path d="M24.8 23 C28 22 29.5 19 29 15.5" />
      {/* stem and leaves */}
      <path d="M32 32 C32.5 38 31 44 32 50.5" />
      <path d="M31.8 41 C27.5 36.5 22.5 38 21 41.5 C25 44 29 44 31.8 41 Z" />
      <path d="M32.2 44.5 C36.5 40 41.5 41.5 43 45 C39 47.5 35 47.5 32.2 44.5 Z" />
    </>
  )
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <radialGradient id={gid} cx="38%" cy="32%" r="75%">
          <stop offset="0" stopColor="var(--seal-light)" />
          <stop offset="0.55" stopColor="var(--seal-mid)" />
          <stop offset="1" stopColor="var(--seal-dark)" />
        </radialGradient>
      </defs>
      {/* a slightly uneven wax edge */}
      <path
        d="M32 2.5 C40 2 46 5 51 9.5 C57 14 61 21 61 29 C62 38 59 45 53 51.5 C47 58 40 61.5 31.5 61.5 C23 61 16 58.5 10.5 52.5 C5 47 2.5 39.5 2.8 31.5 C3 23 6 16 11.5 10.5 C17 5.5 24 3 32 2.5 Z"
        fill={`url(#${gid})`}
      />
      <circle cx="32" cy="32" r="22" fill="none" stroke="rgba(var(--seal-shadow-rgb), 0.45)" strokeWidth="1.3" />
      <circle cx="32.6" cy="32.6" r="22" fill="none" stroke="rgba(var(--seal-light-rgb), 0.3)" strokeWidth="0.8" />
      {/* emboss: a light edge below-right, a shadow edge above-left, then the rose itself */}
      <g fill="none" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" transform="translate(0.7 0.7)" stroke="rgba(var(--seal-light-rgb), 0.42)">
        {rose}
      </g>
      <g fill="none" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" stroke="rgba(var(--seal-shadow-rgb), 0.6)">
        {rose}
      </g>
    </svg>
  )
}
