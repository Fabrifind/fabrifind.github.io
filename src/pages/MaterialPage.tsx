import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import {
  byId,
  evidenceCounts,
  NOT_PUBLISHED,
  orMissing,
  type Evidence,
  type Material,
} from '../data/materials'
import { useCompare } from '../compare/CompareContext'
import { MODES, type BlockKey } from '../config/modes'
import { useMode } from '../mode/ModeContext'
import { useTag } from '../welcome/tag'
import { useProjects } from '../projects/ProjectsContext'
import { HeartIcon } from '../components/icons/icons'
import { useHeart } from '../saved/useHeart'
import { EVIDENCE_LINKS, type RowKey } from '../material/evidenceLinks'
import { alternativesFor } from '../material/alternatives'
import { heroPrice, metrePrice, sellerCount, smallestShort } from '../material/profile'
import { FabricSwatch } from '../components/FabricSwatch/FabricSwatch'
import { PearlPin } from '../components/PearlPin/PearlPin'
import { EvidenceSummary } from '../components/EvidenceStamp/EvidenceStamp'
import { DetailBlock, type DetailRow } from '../components/DetailBlock/DetailBlock'
import { SourcesList } from '../components/SourcesList/SourcesList'
import { StoryNote } from '../components/StoryNote/StoryNote'
import { WhereToBuy } from '../components/WhereToBuy/WhereToBuy'
import { StudioNotes } from '../components/StudioNotes/StudioNotes'
import { PinBoard } from '../components/PinBoard/PinBoard'
import { ComingNext } from './ComingNext'
import { trackViewed } from '../profile/store'
import styles from './MaterialPage.module.css'

/** The material profile: everything about one material, short first, more on request. */
export function MaterialPage() {
  const { id = '' } = useParams()
  const m = byId(id)

  // arriving from an alternative card further down, start at the top
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [id])

  if (!m) return <ComingNext title="Lost a thread" />
  // keyed so notes, show-more and the sources list reset per material
  return <Profile key={m.id} material={m} />
}

function Profile({ material: m }: { material: Material }) {
  const location = useLocation()
  // "Recently viewed" on the profile
  useEffect(() => trackViewed(m.id), [m.id])
  const from = (location.state as { from?: string } | null)?.from
  const fromResults = !!from?.startsWith('/discover')
  const { mode } = useMode()
  // design students (from the welcome tag) get the full story: every block, the story and the sources open
  const student = useTag().role === 'student'
  const opens = (k: BlockKey) => student || MODES[mode].openBlocks.includes(k)

  const b = m.lenses.basic
  const p = m.lenses.practical
  const a = m.lenses.application
  const s = m.lenses.sustainability
  const links = EVIDENCE_LINKS[m.id] ?? {}
  const ev = (key: RowKey): Evidence[] => (links[key] ?? []).map((i) => m.evidence[i]).filter(Boolean)
  const row = (key: RowKey, label: string, value: string | null | undefined): DetailRow => ({
    key,
    label,
    value: orMissing(value),
    evidence: ev(key),
  })

  const feel: DetailRow = {
    key: 'handFeel',
    label: 'hand-feel',
    value: b.handFeel?.length ? (
      <ul className={styles.feel} aria-label="Hand feel">
        {b.handFeel.map((w) => (
          <li key={w}>{w}</li>
        ))}
      </ul>
    ) : (
      NOT_PUBLISHED
    ),
    evidence: ev('handFeel'),
  }

  const gsm = orMissing(b.gsm)
  const alternatives = alternativesFor(m)

  return (
    <article className={styles.page} aria-labelledby="material-title">
      <nav className={styles.crumbs} aria-label="Breadcrumb">
        <Link to={fromResults ? from! : '/library'} className={styles.back}>
          ← back to {fromResults ? 'results' : 'the library'}
        </Link>
        <ol>
          <li>
            <Link to="/library">Swatch Library</Link>
          </li>
          <li>
            <Link to={`/library?family=${encodeURIComponent(m.family)}`}>{m.family}</Link>
          </li>
          <li aria-current="page">{m.name}</li>
        </ol>
      </nav>

      <div className={styles.hero}>
        <div className={styles.centre}>
          <Hero material={m} />
        </div>
        <div className={styles.left}>
          <DetailBlock
            title="Behaviour"
            script="what it is"
            openFirst={opens('behaviour')}
            rows={[
              row('composition', 'composition', b.composition),
              { ...row('gsm', 'weight', b.gsm), value: gsm === NOT_PUBLISHED ? gsm : `${gsm} gsm` },
              row('drape', 'drape', b.drape),
              row('breathability', 'breathability', b.breathability),
              feel,
            ]}
            more={[row('care', 'care', b.care)]}
          />
          <DetailBlock
            title="Sourcing"
            script="can I get it"
            openFirst={opens('sourcing')}
            rows={[
              { ...row('price', 'price', null), value: metrePrice(m) ?? `${NOT_PUBLISHED} per metre` },
              row('smallestBuy', 'smallest buy', p.smallestBuy),
              row('availableInIndia', 'in India', p.availableInIndia),
            ]}
            more={[row('bulkMOQ', 'bulk MOQ', p.bulkMOQ), row('leadTime', 'lead time', p.leadTime)]}
          />
        </div>
        <div className={styles.right}>
          <DetailBlock
            title="Uses"
            script="is it right"
            openFirst={opens('uses')}
            rows={[row('garments', 'suits', a?.garments)]}
            more={[
              row('techniques', 'techniques', a?.techniques),
              row('avoid', 'avoid', a?.avoid),
              row('issues', 'watch for', m.lenses.experiment?.commonIssues),
            ]}
          />
          <DetailBlock
            title="Sustainability"
            script="is it responsible"
            openFirst={opens('sustainability')}
            rows={[row('process', 'process', s?.process), row('endOfLife', 'end of life', s?.endOfLife)]}
            more={[row('certifications', 'ask for', s?.certificationsToAskFor)]}
          />
        </div>
      </div>

      <div className={styles.sections}>
        <SourcesList material={m} defaultOpen={student} />
        <StoryNote material={m} defaultOpen={student} />
        <WhereToBuy material={m} />
        <StudioNotes materialId={m.id} />

        {alternatives.length > 0 && (
          <section className={styles.alts} aria-labelledby="alts-title">
            <h2 id="alts-title" className={styles.altsTitle}>
              similar, but more accessible:
            </h2>
            <PinBoard items={alternatives} label="Similar materials" />
          </section>
        )}
      </div>
    </article>
  )
}

/**
 * Tips the swatch frame toward the cursor, like turning a sample under a lamp.
 * Writes --rx/--ry (degrees) on the element;
 * the CSS does the rest. Mouse/pen only, and off when motion is reduced.
 */
function useTilt(max = 9) {
  const frame = useRef(0)
  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    if (e.pointerType === 'touch' || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const el = e.currentTarget
    const r = el.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width
    const y = (e.clientY - r.top) / r.height
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => {
      el.dataset.tilt = 'on'
      el.style.setProperty('--ry', `${((x - 0.5) * 2 * max).toFixed(2)}deg`)
      el.style.setProperty('--rx', `${((0.5 - y) * 2 * max).toFixed(2)}deg`)
    })
  }
  const onPointerLeave = (e: PointerEvent<HTMLElement>) => {
    cancelAnimationFrame(frame.current)
    const el = e.currentTarget
    delete el.dataset.tilt
    el.style.setProperty('--rx', '0deg')
    el.style.setProperty('--ry', '0deg')
  }
  return { onPointerMove, onPointerLeave }
}

function Hero({ material: m }: { material: Material }) {
  const compare = useCompare()
  const inCompare = compare.has(m.id)
  const { openSave, hasMaterial } = useProjects()
  const saved = hasMaterial(m.id)
  const heart = useHeart(m)
  const small = smallestShort(m)
  const priced = m.lenses.practical.priceINRPerMetre?.min != null
  const subline = [priced && small && `from ${small}`, m.sourcing.length > 0 && sellerCount(m)].filter(Boolean)
  const alsoCalled = m.alsoCalled?.trim()
  const tilt = useTilt()

  return (
    <>
      <p className={styles.family}>{m.family}</p>
      <figure className={styles.frame} {...tilt}>
        <PearlPin className={`${styles.pin} ${styles.pinL}`} size={15} needle={9} />
        <PearlPin className={`${styles.pin} ${styles.pinR}`} size={15} needle={9} />
        <div className={styles.clothWrap}>
          <FabricSwatch id={m.id} className={styles.cloth} />
          <span className={styles.light} aria-hidden="true" />
        </div>
      </figure>
      <h1 id="material-title" className={styles.name}>
        {m.name}
      </h1>
      {alsoCalled && <p className={styles.also}>also called {alsoCalled}</p>}
      <p className={styles.lead}>{m.leadLine}</p>

      <p className={styles.price}>{heroPrice(m)}</p>
      {subline.length > 0 && <p className={styles.subline}>{subline.join(' · ')}</p>}

      <div className={styles.evidence}>
        <EvidenceSummary counts={evidenceCounts(m)} named />
      </div>

      <div className={styles.actions}>
        <button
          type="button"
          className={styles.primary}
          aria-pressed={inCompare}
          disabled={!inCompare && compare.full}
          title={!inCompare && compare.full ? 'The compare tray holds three' : undefined}
          onClick={() => compare.toggle(m.id)}
        >
          {inCompare ? '✓ comparing' : '+ compare'}
        </button>
        <Link className={styles.secondary} to={`/try-on?material=${m.id}`}>
          try it on
        </Link>
        <button
          type="button"
          className={styles.secondary}
          onClick={(e) => openSave({ kind: 'material', materialId: m.id }, e.currentTarget)}
        >
          {saved ? '✓ in my projects' : 'save to my projects'}
        </button>
        <button
          type="button"
          className={styles.ribbon}
          aria-pressed={heart.saved}
          aria-label={heart.label}
          onClick={heart.toggle}
        >
          <HeartIcon size={16} filled={heart.saved} />
          {heart.saved ? 'in wishlist' : 'wishlist'}
        </button>
      </div>
    </>
  )
}
