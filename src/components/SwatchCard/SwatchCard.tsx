import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  breathabilityScore,
  drapeText,
  evidenceCounts,
  gsmText,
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
import { EvidenceSummary } from '../EvidenceStamp/EvidenceStamp'
import { DotsRating } from '../DotsRating/DotsRating'
import { PearlPin } from '../PearlPin/PearlPin'
import { availabilityTags } from '../../material/availability'
import styles from './SwatchCard.module.css'

const HOVER_DELAY = 150
export const DRAG_TYPE = 'application/x-mf-material'

type Props = {
  material: Material
  /** the small tag pinned at the top-left: family name, or why it's in the results */
  label: string
  /** heading level for the name, so the page outline stays right */
  as?: 'h2' | 'h3'
  /** Wishlist: a tag hung from the top corner in place of `label` (e.g. "Price dropped") */
  cornerTag?: ReactNode
  /** Wishlist: the ₹ / m it cost when saved, shown struck through before today's price */
  oldPrice?: number
}

/** The pinned swatch card. Flips on hover (desktop) or Space; a click or Enter opens the material page. */
export function SwatchCard({ material: m, label, as: H = 'h3', cornerTag, oldPrice }: Props) {
  const [flipped, setFlipped] = useState(false)
  const timer = useRef<number>()
  const front = useRef<HTMLDivElement>(null)
  const back = useRef<HTMLDivElement>(null)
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

  // the face you can't see is out of the tab order and the accessibility tree
  useEffect(() => {
    front.current?.toggleAttribute('inert', flipped)
    back.current?.toggleAttribute('inert', !flipped)
  }, [flipped])

  useEffect(() => () => clearTimeout(timer.current), [])

  const onEnter = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setFlipped(true), HOVER_DELAY)
  }
  const onLeave = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setFlipped(false), HOVER_DELAY)
  }
  const open = () => navigate(`/material/${m.id}`, { state: { from } })
  const onClick = (e: React.MouseEvent) => {
    // the buttons and links on the back keep their own jobs
    if ((e.target as HTMLElement).closest('a, button')) return
    open()
  }
  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (e.target !== e.currentTarget) {
      if (e.key === 'Escape') {
        setFlipped(false)
        ;(e.currentTarget as HTMLElement).focus()
      }
      return
    }
    if (e.key === 'Enter') {
      e.preventDefault()
      open()
    } else if (e.key === ' ') {
      e.preventDefault()
      setFlipped((f) => !f)
    } else if (e.key === 'Escape') setFlipped(false)
  }

  return (
    <article
      className={`${styles.card} ${flipped ? styles.flipped : ''}`}
      tabIndex={0}
      aria-labelledby={nameId}
      aria-describedby={`${nameId}-hint`}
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
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setFlipped(false)
      }}
    >
      <span id={`${nameId}-hint`} className="visually-hidden">
        {flipped
          ? 'Showing details. Press Enter to open, Escape to turn back.'
          : 'Press Enter to open, Space to turn over for details.'}
      </span>
      <PearlPin className={styles.pin} size={15} needle={9} />
      {cornerTag ?? <span className={styles.label}>{label}</span>}
      {/* outside the flipping faces, so it stays put while the card turns */}
      <button
        type="button"
        className={styles.ribbon}
        aria-pressed={heart.saved}
        aria-label={heart.label}
        title={heart.saved ? 'In your wishlist' : 'Save to wishlist'}
        onClick={heart.toggle}
      >
        <HeartIcon size={18} filled={heart.saved} />
      </button>

      <div className={styles.flipper}>
        <div ref={front} className={`${styles.face} ${styles.front}`}>
          <FabricSwatch id={m.id} className={styles.cloth} />
          <div className={styles.body}>
            <H id={nameId} className={styles.name}>
              {m.name}
            </H>
            <p className={styles.lead}>{m.leadLine}</p>
            <p className={styles.price}>
              {oldPrice != null && (
                <>
                  <s className={styles.oldPrice}>
                    <span className="visually-hidden">was </span>₹{oldPrice.toLocaleString('en-IN')}
                  </s>{' '}
                  <span className="visually-hidden">now </span>
                </>
              )}
              {priceText(m)}
            </p>
            {/* student: smallest cut; brand: what's available ("bulk available · minimum 100 m") */}
            {bulk ? (
              <p className={styles.tags}>
                <span className="visually-hidden">Availability: </span>
                {availabilityTags(m).join(' · ')}
              </p>
            ) : (
              line.text && line.text !== priceText(m) && <p className={styles.tags}>{line.text}</p>
            )}
            <EvidenceSummary counts={evidenceCounts(m)} />
          </div>
        </div>

        <div ref={back} className={`${styles.face} ${styles.back}`}>
          <p className={styles.backName} aria-hidden="true">
            {m.name}
          </p>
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
            <span>{whereShort(m)}</span>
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
