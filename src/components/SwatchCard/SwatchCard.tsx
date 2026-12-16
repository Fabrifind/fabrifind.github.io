import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  NOT_PUBLISHED,
  breathabilityScore,
  drapeText,
  gsmText,
  madeInIndia,
  orMissing,
  priceText,
  whereShort,
  type Material,
} from '../../data/materials'
import { useCompare } from '../../compare/CompareContext'
import { MODES, bulkScore, cardLine } from '../../config/modes'
import { useMode } from '../../mode/ModeContext'
import { useHeart } from '../../saved/useHeart'
import { HeartIcon } from '../icons/icons'
import { FabricSwatch } from '../FabricSwatch/FabricSwatch'
import { DotsRating } from '../DotsRating/DotsRating'
import { availabilityTags } from '../../material/availability'
import styles from './SwatchCard.module.css'

const HOVER_DELAY = 150
export const DRAG_TYPE = 'application/x-mf-material'

/* the one-time "cards turn over" hint: the first card on screen half-turns once, ever */
const HINT_KEY = 'fabrifind:flip-hint-seen'
let hintOwner: object | null = null

const canHover = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** "Made in India", or the region when it's short; null when there's nothing short and true to say. */
function originShort(m: Material) {
  if (madeInIndia(m)) return 'Made in India'
  const w = whereShort(m)
  return w !== NOT_PUBLISHED && w.length <= 30 ? w : null
}

/** The small circular arrow: the flip button on the front, and beside "Front" on the back. */
function TurnIcon({ size = 13 }: { size?: number }) {
  return (
    <svg
      className={styles.turnIcon}
      viewBox="0 0 16 16"
      width={size}
      height={size}
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M13.2 8.6A5.2 5.2 0 1 1 11.7 4.2" />
      <path d="M12.4 1.8v2.9H9.5" />
    </svg>
  )
}

type Props = {
  material: Material
  /** why the card is here ("closest match"); when it isn't just the family name it shows after the family */
  label: string
  /** heading level for the name, so the page outline stays right */
  as?: 'h2' | 'h3'
  /** Wishlist: a tag hung from the top corner (e.g. "Price dropped") */
  cornerTag?: ReactNode
  /** Wishlist: the ₹ / m it cost when saved, shown struck through before today's price */
  oldPrice?: number
}

/**
 * The swatch-book card, hanging from a binder ring. Mouse: hover turns it over, a click anywhere opens
 * the material page. Touch: the flip icon (bottom-right) turns it. Keyboard: the name is the link, the
 * flip button turns it with Enter or Space.
 */
export function SwatchCard({ material: m, label, as: H = 'h3', cornerTag, oldPrice }: Props) {
  const [flipped, setFlipped] = useState(false)
  const [hinting, setHinting] = useState(false)
  const timer = useRef<number>()
  const card = useRef<HTMLElement>(null)
  const front = useRef<HTMLDivElement>(null)
  const back = useRef<HTMLDivElement>(null)
  const flipBtn = useRef<HTMLButtonElement>(null)
  const frontBtn = useRef<HTMLButtonElement>(null)
  const focusAfter = useRef<'back' | 'front' | null>(null)
  const compare = useCompare()
  const { mode } = useMode()
  const heart = useHeart(m)
  const line = cardLine(m, mode)
  const bulk = MODES[mode].availability === 'bulk'
  const inCompare = compare.has(m.id)
  const s = m.sliderScoresDraft
  const nameId = `card-${m.id}`
  // the profile page offers "back to results" when you came from a Results page
  const location = useLocation()
  const navigate = useNavigate()
  const from: string | undefined =
    (location.state as { from?: string } | null)?.from ??
    (location.pathname === '/discover' ? location.pathname + location.search : undefined)

  const price = priceText(m)
  const minOrder = bulk ? availabilityTags(m).join(' · ') : line.text
  const gsm = orMissing(m.lenses.basic.gsm) === NOT_PUBLISHED ? null : gsmText(m)
  const origin = originShort(m)
  const showMin = !!minOrder && minOrder !== price
  const reason = label && label !== m.family ? label : null
  const familyText = reason ? `${m.family} · ${reason}` : m.family

  // the face you can't see is out of the tab order and the accessibility tree
  useEffect(() => {
    front.current?.toggleAttribute('inert', flipped)
    back.current?.toggleAttribute('inert', !flipped)
    const target = focusAfter.current === 'back' ? frontBtn.current : focusAfter.current === 'front' ? flipBtn.current : null
    focusAfter.current = null
    target?.focus({ preventScroll: true })
  }, [flipped])

  useEffect(() => () => clearTimeout(timer.current), [])

  // first visit: once the first card is well on screen (and, on the landing, once its flying swatch
  // has settled into it), wait a second, then half-turn it and back
  useEffect(() => {
    const el = card.current
    if (!el || hintOwner || reducedMotion()) return
    try {
      if (localStorage.getItem(HINT_KEY)) return
    } catch {
      return
    }
    const me = {}
    hintOwner = me
    let played = false
    let wait: number | undefined
    // the landing's SwatchFlight marks the card's slot "flying" until its swatch has landed
    const slot = el.closest('li')
    const flying = () => slot?.dataset.swatch === 'flying'
    const start = () => {
      if (flying()) {
        slot?.addEventListener('swatchlanded', start, { once: true })
        return
      }
      wait = window.setTimeout(() => {
        // scrolled back up meanwhile: wait for it to land again
        if (flying()) return start()
        played = true
        try {
          localStorage.setItem(HINT_KEY, '1')
        } catch {
          /* private mode: it may play again next visit */
        }
        setHinting(true)
      }, 1000)
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        io.disconnect()
        start()
      },
      { threshold: 0.6 },
    )
    io.observe(el)
    return () => {
      io.disconnect()
      slot?.removeEventListener('swatchlanded', start)
      clearTimeout(wait)
      if (hintOwner === me && !played) hintOwner = null
    }
  }, [])

  const onEnter = (e: PointerEvent) => {
    if (e.pointerType === 'touch' || !canHover()) return
    setHinting(false)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setFlipped(true), HOVER_DELAY)
  }
  const onLeave = (e: PointerEvent) => {
    if (e.pointerType === 'touch' || !canHover()) return
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setFlipped(false), HOVER_DELAY)
  }
  const open = () => navigate(`/material/${m.id}`, { state: { from } })
  const onClick = (e: React.MouseEvent) => {
    // the heart, compare, flip and links keep their own jobs
    if ((e.target as HTMLElement).closest('a, button')) return
    open()
  }
  const turn = (to: boolean) => {
    clearTimeout(timer.current)
    setHinting(false)
    focusAfter.current = to ? 'back' : 'front'
    setFlipped(to)
  }
  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === 'Escape' && flipped) turn(false)
  }

  return (
    <article
      ref={card}
      className={`${styles.card} ${flipped ? styles.flipped : ''} ${hinting ? styles.hint : ''}`}
      aria-labelledby={nameId}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData(DRAG_TYPE, m.id)
        e.dataTransfer.setData('text/plain', m.name)
        e.dataTransfer.effectAllowed = 'copy'
      }}
      onPointerEnter={onEnter}
      onPointerLeave={onLeave}
      onClick={onClick}
      onKeyDown={onKeyDown}
      onBlur={(e) => {
        // focus left the card (and the mouse isn't holding it turned): show the front again
        if (!e.currentTarget.contains(e.relatedTarget as Node) && !e.currentTarget.matches(':hover')) setFlipped(false)
      }}
    >
      {cornerTag}
      {/* outside the turning faces, so the heart stays in the photo's corner and can be clicked on either side */}
      <button
        type="button"
        className={styles.ribbon}
        data-on-photo=""
        aria-pressed={heart.saved}
        aria-label={heart.label}
        title={heart.saved ? 'In your wishlist' : 'Save to wishlist'}
        onClick={heart.toggle}
      >
        <HeartIcon size={18} filled={heart.saved} />
      </button>

      <div className={styles.flipper} onAnimationEnd={() => setHinting(false)}>
        <div ref={front} className={`${styles.face} ${styles.front}`}>
          <div className={styles.photo}>
            <FabricSwatch id={m.id} pinked={false} className={styles.cloth} />
            {/* the fibre family, top-left on the photo, level with the heart */}
            <p className={styles.family} title={familyText} data-on-photo="">
              {familyText}
            </p>
          </div>
          <div className={styles.body}>
            <H id={nameId} className={styles.name}>
              <Link className={styles.nameLink} to={`/material/${m.id}`} state={{ from }} draggable={false}>
                {m.name}
              </Link>
            </H>
            <p className={styles.lead}>{m.leadLine}</p>
            <div className={styles.details}>
              {price !== NOT_PUBLISHED && (
                <p className={styles.price}>
                  {oldPrice != null && (
                    <>
                      <s className={styles.oldPrice}>
                        <span className="visually-hidden">was </span>₹{oldPrice.toLocaleString('en-IN')}
                      </s>{' '}
                      <span className="visually-hidden">now </span>
                    </>
                  )}
                  {price}
                </p>
              )}
              {/* the bottom: minimum order · weight · origin, then the flip icon on its own line at the right */}
              <div className={styles.foot}>
                {/* student: the smallest cut ("from 1 m"); brand: what's available ("bulk available · minimum 100 m"); then weight and origin */}
                {/* kept even when empty, so this card's price lines up with its neighbours' */}
                {!(showMin || gsm || origin) && <p className={styles.line} aria-hidden="true">&nbsp;</p>}
                {(showMin || gsm || origin) && (
                  <p className={styles.line}>
                    {showMin && (
                      <span className={styles.minOrder}>
                        <span className="visually-hidden">{bulk ? 'Availability: ' : 'Smallest cut: '}</span>
                        {minOrder}
                      </span>
                    )}
                    {[gsm, origin].filter(Boolean).map((t, i) => (
                      <span key={i}>
                        {(showMin || i > 0) && <span aria-hidden="true"> · </span>}
                        {t}
                      </span>
                    ))}
                  </p>
                )}
                <button
                  ref={flipBtn}
                  type="button"
                  className={styles.flip}
                  aria-label={`Flip card to see details of ${m.name}`}
                  onClick={() => turn(true)}
                >
                  <TurnIcon size={16} />
                </button>
              </div>
            </div>
          </div>
        </div>

        <div ref={back} className={`${styles.face} ${styles.back}`}>
          <div className={styles.backHead}>
            <p className={styles.backName} aria-hidden="true">
              {m.name}
            </p>
            <button
              ref={frontBtn}
              type="button"
              className={styles.toFront}
              aria-label={`Turn ${m.name} back to the front`}
              onClick={() => turn(false)}
            >
              <TurnIcon />
              <span aria-hidden="true">Front</span>
            </button>
          </div>
          <dl className={styles.ratings}>
            <DotsRating label="breathability" value={breathabilityScore(m)} />
            {/* fluidDrape 5 = most fluid, so it sits at the fluid end */}
            <DotsRating
              label="drape"
              mode="scale"
              ends={['fluid', 'structured']}
              value={s?.fluidDrape != null ? 6 - s.fluidDrape : null}
            />
            <DotsRating label="affordability" value={s?.affordability ?? null} />
            {bulk ? (
              <DotsRating label="bulk" value={bulkScore(m)} />
            ) : (
              <DotsRating label="small cuts" value={s?.smallQtyAvailability ?? null} />
            )}
            <DotsRating label="sustainability" value={s?.sustainability ?? null} />
          </dl>
          <p className={styles.specs}>
            <span>drape: {drapeText(m)}</span> <span aria-hidden="true">·</span> <span>{gsmText(m)}</span>
            {line.full !== line.text && line.full && <span className={styles.full}>{line.full}</span>}
          </p>
          <p className={styles.where}>
            <span className={styles.whereText}>{whereShort(m)}</span>
            <span className={styles.india}>{orMissing(m.lenses.practical.availableInIndia)}</span>
          </p>
          {!!m.lenses.basic.handFeel?.length && (
            <ul className={styles.feel} aria-label="Hand feel">
              {m.lenses.basic.handFeel.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          )}
          <div className={styles.actions}>
            <button
              type="button"
              className={styles.action}
              aria-pressed={inCompare}
              disabled={!inCompare && compare.full}
              title={!inCompare && compare.full ? 'The compare tray holds three' : undefined}
              onClick={() => compare.toggle(m.id)}
            >
              {inCompare ? '✓ comparing' : '+ compare'}
            </button>
            <Link className={`${styles.action} ${styles.open}`} to={`/material/${m.id}`} state={{ from }}>
              open <span aria-hidden="true">→</span>
              <span className="visually-hidden"> {m.name}</span>
            </Link>
          </div>
        </div>
      </div>
    </article>
  )
}
