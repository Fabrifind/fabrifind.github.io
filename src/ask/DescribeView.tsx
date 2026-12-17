import { useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import { byId, priceText } from '../data/materials'
import { smallestShort } from '../material/profile'
import { FabricSwatch } from '../components/FabricSwatch/FabricSwatch'
import { AddSample } from '../components/AddSample/AddSample'
import { VisualSearchPopover } from '../components/VisualSearchPopover/VisualSearchPopover'
import { CloseIcon } from '../components/icons/icons'
import { usePriorities } from '../discover/PrioritiesContext'
import { useMode } from '../mode/ModeContext'
import { discoverHref, keepPhoto } from '../discover/url'
import { clueKey, clueLabel, matchDescription, type Clue, type GeneralMatch, type LibraryMatch } from './local/describe'
import { soundsLike, type DescribeExtra } from './local/describeAnswer'
import { shortName } from './local/engine'
import styles from '../pages/AskFabrifind.module.css'

type Props = {
  extra: DescribeExtra
  /** the newest answer: its question can still be answered */
  latest: boolean
  busy: boolean
  onAsk: (q: string) => void
  onRemove: (removed: string[]) => void
  /** the live AI's answer, shown under "I heard" */
  children?: ReactNode
}

function ClueLists({ fits, misses, base }: { fits: Clue[]; misses: Clue[]; base: string | null }) {
  return (
    <>
      {fits.length > 0 && (
        <p className={styles.clueFit}>
          <span className={styles.clueMark} aria-hidden="true">✓</span>
          <span className="visually-hidden">Matches: </span>
          {fits.map((c) => clueLabel(c, base)).join(', ')}
        </p>
      )}
      {misses.length > 0 && (
        <p className={styles.clueMiss}>
          <span className={styles.clueMark} aria-hidden="true">✕</span>
          <span className="visually-hidden">Doesn’t match: </span>
          {misses.map((c) => clueLabel(c, base)).join(', ')}
        </p>
      )}
    </>
  )
}

function LibraryCard({ match, base }: { match: LibraryMatch; base: string | null }) {
  const m = byId(match.id)!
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
          <span className={styles.strength} data-strength={match.strength.split(' ')[0].toLowerCase()}>
            {match.strength}
          </span>
        </div>
        <ClueLists fits={match.fits} misses={match.misses} base={base} />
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

/** A fabric that isn't in the library: a general description only, never a price, seller or sample. */
function GeneralCard({ match, base }: { match: GeneralMatch; base: string | null }) {
  const closest = byId(match.fabric.closest)
  return (
    <li className={`${styles.fabric} ${styles.general}`}>
      <div className={styles.generalTop} aria-hidden="true">
        <span>{match.fabric.name}</span>
      </div>
      <div className={styles.fabricBody}>
        <div className={styles.fabricHead}>
          <span className={styles.fabricName}>{match.fabric.name}</span>
          <span className={styles.strength} data-strength="general">
            General description
          </span>
        </div>
        <p className={styles.fabricWhy}>{match.fabric.description}</p>
        <ClueLists fits={match.fits} misses={match.misses} base={base} />
        <p className={styles.fabricFacts}>
          <span>Not in the library yet</span>
          {closest && (
            <span>
              closest:{' '}
              <Link to={`/material/${closest.id}`} className={styles.inlineLink}>
                {shortName(closest)}
              </Link>
            </span>
          )}
        </p>
      </div>
    </li>
  )
}

/** "None of these": search with a photo, or ask the community with the description filled in. */
function NoneOfThese({ text }: { text: string }) {
  const [open, setOpen] = useState(false)
  const [photo, setPhoto] = useState(false)
  const photoBtn = useRef<HTMLButtonElement>(null)
  const navigate = useNavigate()
  const { priorities, defaults } = usePriorities()
  const { mode } = useMode()
  return (
    <div className={styles.none}>
      <button type="button" className={styles.moreLink} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        None of these
      </button>
      {open && (
        <div className={styles.noneBox}>
          <p>It may not be in the library yet. Two other ways to find it:</p>
          <div className={styles.noneActions}>
            <span className={styles.nonePhoto}>
              <button
                ref={photoBtn}
                type="button"
                className={styles.reply}
                aria-haspopup="dialog"
                aria-expanded={photo}
                onClick={() => setPhoto((v) => !v)}
              >
                Search with a photo
              </button>
              <AnimatePresence>
                {photo && (
                  <VisualSearchPopover
                    onClose={() => {
                      setPhoto(false)
                      photoBtn.current?.focus()
                    }}
                    onImage={async (src) => {
                      setPhoto(false)
                      await keepPhoto(src)
                      navigate(discoverHref({ photo: '1' }, priorities, defaults, mode))
                    }}
                  />
                )}
              </AnimatePresence>
            </span>
            <Link to={`/community?ask=${encodeURIComponent(text)}`} className={styles.reply}>
              Ask the community
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}

/**
 * The answer to a fabric described from memory: "I heard: …" (each clue can be removed),
 * up to three fabrics under "This could be", one question when it's too close to call,
 * "None of these", and "Order a sample to be sure".
 */
export function DescribeView({ extra, latest, busy, onAsk, onRemove, children }: Props) {
  const removed = useMemo(() => new Set(extra.removed), [extra.removed])
  const clues = extra.clues.filter((c) => !removed.has(clueKey(c)))
  const matches = useMemo(() => (clues.length ? matchDescription(clues, extra.base) : null), [clues.map(clueKey).join(','), extra.base]) // eslint-disable-line react-hooks/exhaustive-deps
  const showFabrics = extra.showFabrics && !!matches
  const general = showFabrics ? matches!.general : null
  const library = showFabrics ? matches!.library.slice(0, general ? 2 : 3) : []
  const count = library.length + (general ? 1 : 0)

  return (
    <div className={styles.describe}>
      <div className={styles.bubble}>
        {extra.clues.length > 0 ? (
          <div className={styles.heard}>
            <span className={styles.readLabel}>I heard:</span>
            <ul className={styles.heardList} aria-label="Clues I heard">
              {extra.clues.map((c) => {
                const k = clueKey(c)
                const off = removed.has(k)
                return (
                  <li key={k}>
                    <button
                      type="button"
                      className={styles.heardClue}
                      aria-pressed={!off}
                      aria-label={off ? `Put back “${clueLabel(c, extra.base)}”` : `Remove “${clueLabel(c, extra.base)}”`}
                      onClick={() => onRemove(off ? extra.removed.filter((x) => x !== k) : [...extra.removed, k])}
                    >
                      {clueLabel(c, extra.base)}
                      {!off && <CloseIcon size={10} />}
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        ) : (
          <p>I couldn’t pick out how it looked or felt from that yet.</p>
        )}
        {general && <p className={styles.describeLine}>{soundsLike(general.fabric.name, general.fabric.closest)}</p>}
        {extra.showFabrics && clues.length === 0 && extra.clues.length > 0 && (
          <p className={styles.describeLine}>Put a clue back to see what it could be.</p>
        )}
        {!extra.showFabrics && extra.question && <p className={styles.describeLine}>One question, so I don’t guess:</p>}
      </div>
      {children}

      {count > 0 && (
        <>
          <h3 className={styles.couldBe}>This could be</h3>
          <ul className={styles.fabrics} data-count={count} aria-label="This could be">
            {general && <GeneralCard match={general} base={extra.base} />}
            {library.map((m) => (
              <LibraryCard key={m.id} match={m} base={extra.base} />
            ))}
          </ul>
        </>
      )}

      {extra.question && (
        <div className={styles.askBack}>
          <p className={styles.askBackText}>{extra.question.text}</p>
          <ul className={styles.askBackOptions} aria-label={extra.question.text}>
            {extra.question.options.map((o) => (
              <li key={o}>
                <button type="button" className={styles.reply} disabled={!latest || busy} onClick={() => onAsk(o)}>
                  {o}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <NoneOfThese text={extra.text} />
      {extra.showFabrics && <p className={styles.sampleNote}>Order a sample to be sure.</p>}
    </div>
  )
}
