import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import { families } from '../data/materials'
import { rank, readSearch } from '../ranking'
import { useMode } from '../mode/ModeContext'
import { usePriorities } from '../discover/PrioritiesContext'
import { PageHeading } from '../components/PageHeading/PageHeading'
import { FamilyTabs } from '../components/FamilyTabs/FamilyTabs'
import { PinBoard } from '../components/PinBoard/PinBoard'
import { PrioritiesPanel, PrioritiesSheet } from '../components/PrioritiesPanel/PrioritiesPanel'
import styles from './Library.module.css'

const ALL = 'All'
// no search here: the order comes from the "what matters to me" sliders alone
const NO_SEARCH = readSearch('')
const NONE = new Set<string>()

export function Library() {
  const [params, setParams] = useSearchParams()
  const asked = params.get('family')
  const active = asked && families.includes(asked) ? asked : ALL
  // the same values as the Results panel, so moving a slider here carries over there
  const { priorities, setPriorities, reset } = usePriorities()
  const { mode } = useMode()
  const [sheet, setSheet] = useState(false)

  const items = useMemo(
    () =>
      rank(NO_SEARCH, NONE, priorities, mode)
        .map((r) => r.material)
        .filter((m) => active === ALL || m.family === active)
        .map((m) => ({ material: m, label: m.family })),
    [active, priorities, mode],
  )

  return (
    <div className={styles.page}>
      <PrioritiesPanel value={priorities} onChange={setPriorities} onReset={reset} />

      <section className={styles.main} aria-labelledby="library-title">
        <PageHeading id="library-title" as="h1" script="all our materials, by family" title="Swatch Library" />
        <div className={styles.tabs}>
          <FamilyTabs
            options={[ALL, ...families]}
            active={active}
            controls="library-board"
            onChange={(f) => setParams(f === ALL ? {} : { family: f }, { replace: true })}
          />
        </div>
        <div className={styles.countRow}>
          <p className={styles.count} aria-live="polite">
            {items.length} {items.length === 1 ? 'material' : 'materials'}, best first
          </p>
          <button type="button" className={styles.mattersBtn} onClick={() => setSheet(true)}>
            what matters <span aria-hidden="true">✦</span>
          </button>
        </div>
        <div
          id="library-board"
          role="tabpanel"
          aria-label={active === ALL ? 'All materials' : active}
          className={styles.board}
        >
          <PinBoard items={items} label={`${items.length} materials, best first`} headingLevel="h2" />
        </div>
      </section>

      <AnimatePresence>
        {sheet && (
          <PrioritiesSheet
            value={priorities}
            onChange={setPriorities}
            onReset={reset}
            onClose={() => setSheet(false)}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
