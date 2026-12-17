import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import {
  byId,
  evidenceCounts,
  NOT_BY_METRE,
  NOT_PUBLISHED,
  orMissing,
  type Evidence,
  type Material,
} from '../data/materials'
import { useCompare } from '../compare/CompareContext'
import { MODES, clip, type BlockKey, type Mode } from '../config/modes'
import { useMode } from '../mode/ModeContext'
import { useTag } from '../welcome/tag'
import { useProjects } from '../projects/ProjectsContext'
import { HeartIcon } from '../components/icons/icons'
import { useHeart } from '../saved/useHeart'
import { EVIDENCE_LINKS, type RowKey } from '../material/evidenceLinks'
import { alternativesFor } from '../material/alternatives'
import { heroPrice, metrePrice, notByMetreDetail, sellerCount, smallestShort } from '../material/profile'
import { FabricSwatch } from '../components/FabricSwatch/FabricSwatch'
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
  // design students (from the welcome tag) get the story and the sources open further down
  const student = useTag().role === 'student'

  // which blocks are open: the view's own blocks to start with, and again after switching the view
  const [open, setOpen] = useState<BlockKey[]>(MODES[mode].openBlocks)
  useEffect(() => setOpen(MODES[mode].openBlocks), [mode])
  const toggle = (k: BlockKey) => setOpen((o) => (o.includes(k) ? o.filter((x) => x !== k) : [...o, k]))
  // on a phone the blocks stack in the view's order
  const order = (k: BlockKey) => ({ '--order': BLOCK_ORDER[mode].indexOf(k) + 1 }) as CSSProperties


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
    label: 'Hand feel',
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
  const small = smallestShort(m)

  // the one-line summaries on the closed blocks: only what the data really has
  const summary = {
    behaviour: [
      has(b.drape) && `${lower(b.drape!)} drape`,
      has(b.gsm) && `${b.gsm} gsm`,
      has(b.breathability) && `${lower(b.breathability!)} breathability`,
    ],
    sourcing: [metrePrice(m), small && (/^\d/.test(small) ? `from ${small}` : small), has(p.availableInIndia) && inIndia(p.availableInIndia!)],
    uses: [has(a?.garments) && a!.garments],
    sustainability: [has(s?.process) && firstClause(s!.process!), has(s?.endOfLife) && lower(firstClause(s!.endOfLife!))],
  }
  const line = (k: BlockKey) => summary[k].filter(Boolean).join(' · ')

  return (
    <article className={styles.page} aria-labelledby="material-title">
      <nav className={styles.crumbs} aria-label="Breadcrumb">
        <Link to={fromResults ? from! : '/library'} className={styles.back}>
          ← Back to {fromResults ? 'results' : 'the library'}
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
            summary={line('behaviour')}
            open={open.includes('behaviour')}
            onToggle={() => toggle('behaviour')}
            style={order('behaviour')}
            rows={[
              row('composition', 'Composition', b.composition),
              { ...row('gsm', 'Weight', b.gsm), value: gsm === NOT_PUBLISHED ? gsm : `${gsm} gsm` },
              row('drape', 'Drape', b.drape),
              row('breathability', 'Breathability', b.breathability),
              feel,
              row('care', 'Care', b.care),
            ]}
          />
          <DetailBlock
            title="Sourcing"
            script="can I get it"
            summary={line('sourcing')}
            open={open.includes('sourcing')}
            onToggle={() => toggle('sourcing')}
            style={order('sourcing')}
            rows={[
              { ...row('price', 'Price', null), value: metrePrice(m) ?? `${NOT_PUBLISHED} per metre` },
              row('smallestBuy', 'Smallest buy', p.smallestBuy),
              row('availableInIndia', 'In India', p.availableInIndia),
              row('bulkMOQ', 'Bulk MOQ', p.bulkMOQ),
              row('leadTime', 'Lead time', p.leadTime),
            ]}
          />
        </div>
        <div className={styles.right}>
          <DetailBlock
            title="Uses"
            script="is it right"
            summary={line('uses')}
            open={open.includes('uses')}
            onToggle={() => toggle('uses')}
            style={order('uses')}
            rows={[
              row('garments', 'Suits', a?.garments),
              row('techniques', 'Techniques', a?.techniques),
              row('avoid', 'Avoid', a?.avoid),
              row('issues', 'Watch for', m.lenses.experiment?.commonIssues),
            ]}
          />
          <DetailBlock
            title="Sustainability"
            script="is it responsible"
            summary={line('sustainability')}
            open={open.includes('sustainability')}
            onToggle={() => toggle('sustainability')}
            style={order('sustainability')}
            rows={[
              row('process', 'Process', s?.process),
              row('endOfLife', 'End of life', s?.endOfLife),
              row('certifications', 'Ask for', s?.certificationsToAskFor),
            ]}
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

/** On a phone the four blocks stack in this order, by view. */
const BLOCK_ORDER: Record<Mode, BlockKey[]> = {
  student: ['behaviour', 'uses', 'sourcing', 'sustainability'],
  brand: ['sourcing', 'sustainability', 'behaviour', 'uses'],
}

const has = (v: string | null | undefined) => orMissing(v) !== NOT_PUBLISHED
const lower = (v: string) => v.charAt(0).toLowerCase() + v.slice(1)
/** "Made here" → "made in India", "Hard to reach" → "hard to reach in India". */
const inIndia = (v: string) => {
  const t = lower(v.trim()).replace(/\bhere\b/, 'in India')
  return /india/i.test(t) ? t : `${t} in India`
}
/** The first clause of a longer sentence, kept short for a summary. */
const firstClause = (v: string) => clip(v.split(/;|\(|\.\s|,\s/)[0].trim().replace(/\.$/, ''), 48)

/** Scrolls a section into view under the fixed top bar. */
function scrollToSection(titleId: string) {
  const section = document.getElementById(titleId)?.closest('section')
  if (!section) return
  const bar = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-h')) || 72
  const y = section.getBoundingClientRect().top + window.scrollY - bar - 24
  const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches
  window.scrollTo({ top: y, behavior: smooth ? 'smooth' : 'auto' })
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
  const { mode } = useMode()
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
  const counts = evidenceCounts(m)
  const verified = counts.find((c) => c.status === 'Verified')?.count ?? 0
  const total = m.evidence.length
  // "₹370–480 / m": the "/ m" smaller
  const price = metrePrice(m)
  // not sold by the metre (e.g. finished pieces only): a short label, the detail under it
  const notByMetre = notByMetreDetail(m)

  const openSources = () => {
    // open the list first, then scroll once it has started to grow (opening it would cut a scroll short)
    const more = document.querySelector<HTMLButtonElement>('[aria-controls="sources-list"]')
    if (more?.getAttribute('aria-expanded') === 'false') more.click()
    requestAnimationFrame(() => requestAnimationFrame(() => scrollToSection('sources-title')))
  }

  return (
    <>
      <p className={styles.family}>{m.family}</p>
      <figure className={styles.frame} {...tilt}>
        <FabricSwatch id={m.id} pinked={false} className={styles.cloth} />
        <button
          type="button"
          className={styles.heart}
          aria-pressed={heart.saved}
          aria-label={heart.label}
          title={heart.saved ? 'In your wishlist' : 'Save to wishlist'}
          onClick={heart.toggle}
        >
          <HeartIcon size={18} filled={heart.saved} />
        </button>
      </figure>
      <h1 id="material-title" className={styles.name}>
        {m.name}
      </h1>
      {alsoCalled && <p className={styles.also}>also called {alsoCalled}</p>}
      <p className={styles.lead}>{m.leadLine}</p>

      {price ? (
        <p className={styles.price}>
          {price.endsWith(' / m') ? (
            <>
              {price.slice(0, -4)} <span className={styles.perM}>/ m</span>
            </>
          ) : (
            price
          )}
        </p>
      ) : notByMetre ? (
        <>
          <p className={styles.price}>{NOT_BY_METRE}</p>
          <p className={styles.priceDetail}>{notByMetre}</p>
        </>
      ) : (
        <p className={styles.price}>{heroPrice(m)}</p>
      )}
      {subline.length > 0 && <p className={styles.subline}>{subline.join(' · ')}</p>}

      <button type="button" className={styles.primary} onClick={() => scrollToSection('buy-title')}>
        {!price && notByMetre
          ? 'See where it’s sold →'
          : MODES[mode].primaryAction === 'quote'
            ? 'Request a quote →'
            : 'Order a sample →'}
      </button>

      <div className={styles.links}>
        <Link className={styles.link} to={`/try-on?material=${m.id}`}>
          Try it on
        </Link>
        <button
          type="button"
          className={styles.link}
          aria-pressed={inCompare}
          disabled={!inCompare && compare.full}
          title={!inCompare && compare.full ? 'The compare tray holds three' : undefined}
          onClick={() => compare.toggle(m.id)}
        >
          {inCompare ? '✓ Comparing' : '+ Compare'}
        </button>
        <button
          type="button"
          className={styles.link}
          onClick={(e) => openSave({ kind: 'material', materialId: m.id }, e.currentTarget)}
        >
          {saved ? '✓ In my projects' : 'Save to project'}
        </button>
        <Link className={styles.link} to={`/chat?ask=${encodeURIComponent(`Tell me about ${m.name.replace(/\s*\(.*?\)/g, '')}`)}`}>
          Ask about it
        </Link>
      </div>

      {total > 0 && (
        <p className={styles.trust}>
          {verified > 0 ? (
            <>
              <span aria-hidden="true">✓ </span>
              {verified} of {total} facts checked against a source
            </>
          ) : (
            'Facts not yet checked against a source'
          )}{' '}
          ·{' '}
          <button type="button" className={styles.trustLink} onClick={openSources}>
            see sources
          </button>
        </p>
      )}
    </>
  )
}
