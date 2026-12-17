import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import { contextLabels, isOn, rank, readSearch, type Priorities } from '../ranking'
import { MODES, isMode } from '../config/modes'
import { useMode } from '../mode/ModeContext'
import { readPhoto, readPriorities, writePriorities } from '../discover/url'
import { usePriorities } from '../discover/PrioritiesContext'
import { rememberSearch } from '../discover/lastSearch'
import { PrioritiesPanel, PrioritiesSheet } from '../components/PrioritiesPanel/PrioritiesPanel'
import { ReadingTags, type ShownTag } from '../components/ReadingTags/ReadingTags'
import { PinBoard } from '../components/PinBoard/PinBoard'
import { Polaroid } from '../components/Polaroid/Polaroid'
import { ExampleChips } from '../components/ExampleChips/ExampleChips'
import { useTag } from '../welcome/tag'
import { AVAIL_FILTERS, availabilityRank, isAvailFilter, supplies } from '../material/availability'
import styles from './Discover.module.css'

const GUIDED_KEYS = ['type', 'feel', 'priority'] as const

export function Discover() {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const { priorities: kept, setPriorities: keep, reset: resetKept, defaults } = usePriorities()
  const { mode, setMode } = useMode()
  const [sheet, setSheet] = useState(false)

  // ?mode= wins when the page opens (a shared link), then follows the top bar
  useEffect(() => {
    const m = params.get('mode')
    if (isMode(m)) setMode(m, { quiet: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const q = params.get('q')?.trim() ?? ''
  const photo = params.get('photo') === '1'
  const guided = GUIDED_KEYS.map((k) => params.get(k)).filter((v): v is string => !!v && v !== 'other')
  const removed = useMemo(() => new Set((params.get('x') ?? '').split(',').filter(Boolean)), [params])

  // The URL wins (shared links); otherwise the values set on the landing carry over.
  const priorities = useMemo(() => readPriorities(params, kept), [params, kept])
  useEffect(() => {
    if (JSON.stringify(priorities) !== JSON.stringify(kept)) keep(priorities)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [priorities])

  const update = useCallback(
    (fn: (p: URLSearchParams) => void) =>
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          fn(next)
          return next
        },
        { replace: true },
      ),
    [setParams],
  )

  const setPriorities = useCallback(
    (p: Priorities) => {
      keep(p)
      update((next) => writePriorities(next, p, defaults))
    },
    [keep, update, defaults],
  )
  const resetPriorities = useCallback(() => {
    resetKept()
    update((next) => writePriorities(next, defaults, defaults))
  }, [resetKept, update, defaults])

  useEffect(() => {
    if (params.get('mode') !== mode) update((next) => next.set('mode', mode))
  }, [mode, params, update])

  const reading = useMemo(() => readSearch(q, guided), [q, guided.join('|')]) // eslint-disable-line react-hooks/exhaustive-deps
  const ranked = useMemo(() => rank(reading, removed, priorities, mode), [reading, removed, priorities, mode])
  const hasSearch = !!q || guided.length > 0
  const labels = useMemo(() => contextLabels(ranked, hasSearch, mode), [ranked, hasSearch, mode])
  // how much they need: ?avail= wins, else the welcome tag's answer (Q4)
  const { qty } = useTag()
  const availParam = params.get('avail')
  const avail = isAvailFilter(availParam) ? availParam : (qty ?? 'any')
  const byAvailability = mode === 'brand' && params.get('sort') === 'avail'
  const fitting = ranked.filter((r) => supplies(r.material, avail))
  const shown = byAvailability
    ? [...fitting].sort((a, b) => availabilityRank(b.material) - availabilityRank(a.material))
    : fitting
  const items = shown.map((r) => ({
    material: r.material,
    label: labels.get(r.material.id) ?? r.material.family,
  }))

  const shownTags: ShownTag[] = [
    ...reading.named
      .filter((m) => !removed.has(`m-${m.id}`))
      .map((m) => ({ id: `m-${m.id}`, label: m.name })),
    ...reading.tags
      .filter((t) => isOn(t, removed))
      .map((t) => ({ id: t.id, label: t.label, noMatch: t.noMatch })),
  ]
  const removeTag = (id: string) => update((next) => next.set('x', [...removed, id].join(',')))

  // the sentence: what they typed, or their guided answers read back
  const sentence = q || sentenceFromGuided(params)
  const [draft, setDraft] = useState(sentence)
  // remembered for this tab, so Compare's pick knows what's being made
  useEffect(() => rememberSearch(sentence), [sentence])
  useEffect(() => setDraft(sentence), [sentence])
  // the sentence wraps instead of cutting off, so the box grows with it
  const box = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  }, [draft])
  const submit = (e?: FormEvent) => {
    e?.preventDefault()
    const v = draft.trim()
    if (!v || v === sentence) return
    // a new sentence starts a fresh reading
    update((next) => {
      next.set('q', v)
      next.delete('x')
      GUIDED_KEYS.forEach((k) => next.delete(k))
    })
  }

  const empty = !photo && reading.unrecognised

  return (
    <div className={styles.page}>
      <PrioritiesPanel
        value={priorities}
        onChange={setPriorities}
        onReset={resetPriorities}
      />

      <section className={styles.main} aria-labelledby="results-title">
        <header className={styles.head}>
          {photo ? (
            <div className={styles.photoRow}>
              <Polaroid src={readPhoto()} />
              <div>
                <h1 id="results-title" className="visually-hidden">
                  Materials for your photo
                </h1>
                <p className={styles.photoNote}>
                  photo matching comes next. Showing materials by your priorities.
                </p>
              </div>
            </div>
          ) : (
            <form className={styles.sentenceForm} onSubmit={submit} role="search">
              <h1 id="results-title" className="visually-hidden">
                Materials for {sentence || 'you'}
              </h1>
              <label htmlFor="results-q" className={styles.kicker}>
                you're making
              </label>
              <textarea
                ref={box}
                id="results-q"
                className={styles.sentence}
                value={draft}
                rows={1}
                placeholder="what are you making?"
                autoComplete="off"
                enterKeyHint="search"
                onChange={(e) => setDraft(e.target.value.replace(/\n/g, ' '))}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter') return
                  e.preventDefault()
                  submit()
                }}
                onBlur={() => submit()}
              />
            </form>
          )}
          {!empty && <ReadingTags tags={shownTags} onRemove={removeTag} />}
          {!photo && sentence && (
            <Link to={`/chat?ask=${encodeURIComponent(sentence)}`} className={styles.talk}>
              Talk it through in Ask Fabrifind <span aria-hidden="true">→</span>
            </Link>
          )}
          {reading.bulkQty && MODES[mode].availability === 'small' && (
            <p className={styles.modeNote}>
              looks like a bulk order.{' '}
              <button type="button" onClick={() => setMode('brand')}>
                Switch to {MODES.brand.label}?
              </button>
            </p>
          )}
          <button type="button" className={styles.mattersBtn} onClick={() => setSheet(true)}>
            what matters <span aria-hidden="true">✦</span>
          </button>
        </header>

        {empty ? (
          <div className={styles.empty}>
            <p className={styles.emptyNote}>no thread to pull on that one yet. Try one of these?</p>
            <ExampleChips baseDelay={0} onPick={(v) => navigate(`/discover?q=${encodeURIComponent(v)}`)} />
          </div>
        ) : (
          <>
            <div className={styles.availRow}>
              <label className={styles.availField}>
                <span>Amount</span>
                <select
                  value={avail}
                  onChange={(e) => update((next) => next.set('avail', e.target.value))}
                >
                  {AVAIL_FILTERS.map((f) => (
                    <option key={f.value} value={f.value}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </label>
              {mode === 'brand' && (
                <label className={styles.availField}>
                  <span>Sort</span>
                  <select
                    value={byAvailability ? 'avail' : 'match'}
                    onChange={(e) =>
                      update((next) => (e.target.value === 'avail' ? next.set('sort', 'avail') : next.delete('sort')))
                    }
                  >
                    <option value="match">Best match</option>
                    <option value="avail">Availability</option>
                  </select>
                </label>
              )}
            </div>
            <p className={styles.count} aria-live="polite">
              {items.length} {items.length === 1 ? 'material' : 'materials'}, {byAvailability ? 'most available first' : 'best first'}
            </p>
            {items.length === 0 && avail !== 'any' && (
              <p className={styles.modeNote}>
                no seller here supplies that amount yet.{' '}
                <button type="button" onClick={() => update((next) => next.set('avail', 'any'))}>
                  Show every amount
                </button>
              </p>
            )}
            <PinBoard items={items} label={byAvailability ? 'Matching materials, most available first' : 'Matching materials, best first'} />
          </>
        )}
      </section>

      <AnimatePresence>
        {sheet && (
          <PrioritiesSheet
            value={priorities}
            onChange={setPriorities}
            onReset={resetPriorities}
            onClose={() => setSheet(false)}
          />
        )}
      </AnimatePresence>
    </div>
  )
}

function sentenceFromGuided(params: URLSearchParams) {
  const type = params.get('type')
  const feel = params.get('feel')
  if (!type && !feel) return ''
  const noun = !type || type === 'other' ? 'piece' : type === 'trousers' ? 'pair of trousers' : type
  return `a ${feel ? `${feel} ` : ''}${noun}`
}
